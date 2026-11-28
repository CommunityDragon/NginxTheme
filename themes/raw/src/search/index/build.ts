// Builds the search index from files.exported.txt, the list of every file path in a patch, one per
// line ("game/assets/characters/ahri/ahri.bin"). The worker streams the download into builder()
// chunk by chunk, so the list is never held as one string, and finish() returns the Built index
// that the worker stores in IndexedDB and open() makes queryable. The layout of what it returns is
// documented field by field on the Built interface in search/index/types.ts.
import type { Built } from './types.ts'
import { FORMAT } from './format.ts'
import { isTokenByte, latin1Decoder } from './text.ts'
import { Uint32List } from './u32.ts'
import { hashBackwards, Interner } from './intern.ts'

/**
 * The key folders are sorted by: the path with every "/" turned into "\x01", which sorts below
 * every character a name can hold. A folder then sorts directly before everything inside it, so a
 * folder's whole subtree is one contiguous range of folder ids. builder() sorts the folders by this
 * key, and findFolder() binary-searches them with it, so both must use the same function.
 */
export const folderSortKey = (path: string) => path.replaceAll('/', '\x01')

/**
 * A streaming index builder: call push() with each downloaded chunk of files.exported.txt (as
 * bytes, split anywhere), then finish() once to get the Built index.
 */
export function builder() {
  // Folders get ids in the order they are first seen; finish() renumbers them in sorted order.
  // Folder 0 is the patch root, whose path is ''. Folder paths start with "/" ('/game/assets').
  const folderIdByPath = new Map([['', 0]])
  const folderPaths = ['']
  const folderParents = [0]
  const names = new Interner(20)

  // One entry per file, in list order: the (unsorted) id of its folder and the id of its name.
  const fileFolders = new Uint32List(1 << 20)
  const fileNames = new Uint32List(1 << 20)

  // The bytes after the last '\n' of the previous chunk: the start of a line not finished yet.
  let leftover = new Uint8Array(0)

  // The folder part of the previous line and its id. Files of a folder are listed together, so
  // most lines repeat the folder of the line before and can skip the Map lookup.
  let lastFolderBytes = new Uint8Array(512)
  let lastFolderLength = -1
  let lastFolderId = 0

  /** The id of folder `path`, adding it and, first, any of its ancestors that are new. */
  const folderId = (path: string): number => {
    let id = folderIdByPath.get(path)
    if (id === undefined) {
      const parentId = folderId(path.slice(0, path.lastIndexOf('/')))
      id = folderPaths.length
      folderIdByPath.set(path, id)
      folderPaths.push(path)
      folderParents.push(parentId)
    }
    return id
  }

  /** Adds the file on the line bytes[lineStart .. lineEnd), which has no '\n'. */
  const addLine = (bytes: Uint8Array, lineStart: number, lineEnd: number) => {
    if (lineEnd > lineStart && bytes[lineEnd - 1] === 13) lineEnd-- // drop a '\r' (CRLF lists)
    if (lineEnd <= lineStart) return // skip empty lines

    // Walk back from the end to the last "/" (47), hashing the name on the way (FNV-1a, as
    // hashBackwards() does). Afterwards `slash` is at that "/", or before the line for a file in
    // the patch root.
    let slash = lineEnd - 1
    let nameHash = 0x811c9dc5
    for (let byte: number; slash >= lineStart && (byte = bytes[slash]) !== 47; slash--)
      nameHash = Math.imul(nameHash ^ byte, 0x01000193)
    const folderLength = slash < lineStart ? 0 : slash - lineStart

    // Look the folder up only when it differs from the previous line's.
    let sameFolder = folderLength === lastFolderLength
    for (let i = 0; sameFolder && i < folderLength; i++)
      sameFolder = lastFolderBytes[i] === bytes[lineStart + i]
    if (!sameFolder) {
      if (folderLength > lastFolderBytes.length) lastFolderBytes = new Uint8Array(folderLength * 2)
      lastFolderBytes.set(bytes.subarray(lineStart, lineStart + folderLength))
      lastFolderLength = folderLength
      lastFolderId = folderId(
        folderLength
          ? `/${latin1Decoder.decode(bytes.subarray(lineStart, lineStart + folderLength))}`
          : '',
      )
    }

    fileFolders.push(lastFolderId)
    fileNames.push(names.id(bytes, slash + 1, lineEnd, nameHash >>> 0))
  }

  return {
    /** Adds the complete lines in `chunk` and keeps any unfinished last line for the next one. */
    push(chunk: Uint8Array) {
      let bytes = chunk
      if (leftover.length) {
        bytes = new Uint8Array(leftover.length + chunk.length)
        bytes.set(leftover)
        bytes.set(chunk, leftover.length)
      }
      let lineStart = 0
      for (let lineEnd = bytes.indexOf(10); lineEnd >= 0; lineEnd = bytes.indexOf(10, lineStart)) {
        addLine(bytes, lineStart, lineEnd)
        lineStart = lineEnd + 1
      }
      leftover = bytes.slice(lineStart)
    },

    /** Adds a last line without '\n', if any, and lays out the finished index. */
    finish(): Built {
      if (leftover.length) addLine(leftover, 0, leftover.length)

      // Step 1: sort the folders by folderSortKey(), so each subtree is a contiguous id range.
      // sortedToOld[newId] is a folder's id from the scan, oldToSorted[oldId] its new one. The old
      // id is appended to each key after a "\0" (below every key character) to recover it.
      const folderCount = folderPaths.length
      const sortedToOld = folderPaths
        .map((path, i) => `${folderSortKey(path)}\0${i}`)
        .sort()
        .map(key => +key.slice(key.lastIndexOf('\0') + 1))
      const oldToSorted = new Uint32Array(folderCount)
      for (let i = 0; i < folderCount; i++) oldToSorted[sortedToOld[i]] = i
      const sortedPaths = sortedToOld.map(oldId => folderPaths[oldId])

      // subtreeEnd[folder]: one past the last folder in its subtree. Each folder starts as its own
      // end; going from the last folder to the first, every folder then pushes its end up to its
      // parent, which always sorts before it.
      const subtreeEnd = new Uint32Array(folderCount)
      for (let folder = 0; folder < folderCount; folder++) subtreeEnd[folder] = folder + 1
      for (let folder = folderCount - 1; folder > 0; folder--) {
        const parent = oldToSorted[folderParents[sortedToOld[folder]]]
        if (subtreeEnd[folder] > subtreeEnd[parent]) subtreeEnd[parent] = subtreeEnd[folder]
      }

      // Step 2: number the items. Items 0 .. folderCount - 1 are the folders in sorted order, and
      // the files follow, grouped by folder in that same order. Every item gets its parent folder
      // and its name id; the root has no name, marked 0xffffffff.
      const fileCount = fileFolders.length
      const itemCount = folderCount + fileCount
      const itemParent = new Uint32Array(itemCount)
      const itemName = new Uint32Array(itemCount)
      itemName[0] = 0xffffffff

      // A folder's name is the part of its path after the last "/", interned like file names so a
      // query finds folders and files by name the same way.
      const nameBytes = new Uint8Array(512)
      for (let folder = 1; folder < folderCount; folder++) {
        const path = sortedPaths[folder]
        itemParent[folder] = oldToSorted[folderParents[sortedToOld[folder]]]
        let nameLength = 0
        for (let i = path.lastIndexOf('/') + 1; i < path.length; i++)
          nameBytes[nameLength++] = path.charCodeAt(i)
        itemName[folder] = names.id(
          nameBytes,
          0,
          nameLength,
          hashBackwards(nameBytes, 0, nameLength),
        )
      }

      // Counting sort of the files by their folder's new id. fileStart[folder + 1] first counts the
      // files in each folder; the running sum then turns it into each folder's first file.
      const fileStart = new Uint32Array(folderCount + 1)
      const fileFolderIds = fileFolders.array
      const fileNameIds = fileNames.array
      for (let file = 0; file < fileCount; file++) fileStart[oldToSorted[fileFolderIds[file]] + 1]++
      for (let folder = 0; folder < folderCount; folder++)
        fileStart[folder + 1] += fileStart[folder]
      const nextFileSlot = fileStart.slice(0, folderCount)
      for (let file = 0; file < fileCount; file++) {
        const folder = oldToSorted[fileFolderIds[file]]
        const item = folderCount + nextFileSlot[folder]++
        itemParent[item] = folder
        itemName[item] = fileNameIds[file]
      }

      // Step 3: name -> the items called that, a counting sort of items 1 .. itemCount - 1 (all but
      // the nameless root) by name id. Items are visited in id order, so within each name the
      // folders come first, then the files in tree order.
      const nameCount = names.count
      const nameStart = new Uint32Array(nameCount + 1)
      for (let i = 1; i < itemCount; i++) nameStart[itemName[i] + 1]++
      for (let name = 0; name < nameCount; name++) nameStart[name + 1] += nameStart[name]
      const nextNameSlot = nameStart.slice(0, nameCount)
      const nameItems = new Uint32Array(itemCount - 1)
      for (let i = 1; i < itemCount; i++) nameItems[nextNameSlot[itemName[i]]++] = i

      // Step 4: token -> the names containing it. One pass over the '\n'-separated names buffer
      // splits each name into tokens (runs of 0-9 and a-z) and records one (token, name) pair per
      // distinct token of each name.
      const tokens = new Interner(17)
      const pairTokens = new Uint32List(1 << 22)
      const pairNames = new Uint32List(1 << 22)
      // lastNameOfToken[token]: the name the token was last recorded for, plus one (0 = never), so
      // a token that occurs twice in one name is recorded once.
      const lastNameOfToken = new Uint32List(1 << 17)
      const namesBuffer = names.bytes
      let nameIndex = 0
      let tokenStart = -1
      let tokenHash = 0
      for (let i = 0; i < names.byteLength; i++) {
        const byte = namesBuffer[i]
        if (isTokenByte[byte]) {
          if (tokenStart < 0) {
            tokenStart = i
            tokenHash = 0x811c9dc5
          }
          tokenHash = Math.imul(tokenHash ^ byte, 0x01000193)
          continue
        }
        // Any other byte ends the token in progress, if there is one.
        if (tokenStart >= 0) {
          const token = tokens.id(namesBuffer, tokenStart, i, tokenHash >>> 0)
          if (token >= lastNameOfToken.length) lastNameOfToken.push(0) // a new token is the next id
          if (lastNameOfToken.array[token] !== nameIndex + 1) {
            lastNameOfToken.array[token] = nameIndex + 1
            pairTokens.push(token)
            pairNames.push(nameIndex)
          }
          tokenStart = -1
        }
        if (byte === 10) nameIndex++ // '\n': the next name starts
      }

      // Counting sort of the pairs by token gives the posting lists: post[postStart[token] ..
      // postStart[token + 1]) are the names containing the token, in increasing name id.
      const tokenCount = tokens.count
      const postStart = new Uint32Array(tokenCount + 1)
      for (let pairIndex = 0; pairIndex < pairTokens.length; pairIndex++)
        postStart[pairTokens.array[pairIndex] + 1]++
      for (let token = 0; token < tokenCount; token++) postStart[token + 1] += postStart[token]
      const nextPostingSlot = postStart.slice(0, tokenCount)
      const post = new Uint32Array(pairTokens.length)
      for (let pairIndex = 0; pairIndex < pairTokens.length; pairIndex++)
        post[nextPostingSlot[pairTokens.array[pairIndex]]++] = pairNames.array[pairIndex]

      return {
        v: FORMAT,
        dirs: sortedPaths.join('\n'),
        names: names.text(),
        nameOff: names.offsets.done(),
        dict: tokens.text(),
        tokOff: tokens.offsets.done(),
        postStart,
        post,
        nDirs: folderCount,
        dirEnd: subtreeEnd,
        fileStart,
        itemParent,
        itemName,
        nameStart,
        nameItems,
      }
    },
  }
}
