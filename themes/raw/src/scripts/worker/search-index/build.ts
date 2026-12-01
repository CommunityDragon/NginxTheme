// Builds the search index from files.exported.txt, the list of every file path in a patch, one per
// line ("game/assets/characters/ahri/ahri.bin"). The worker streams the download into builder()
// chunk by chunk, so the list is never held as one string, and finish() returns the Built index
// that the worker stores in IndexedDB and open() makes queryable. The layout of what it returns is
// documented field by field on the Built interface in types.ts.
//
// This is hot code: push() runs addLine() for every line of a list of up to a million files.
// addLine() stays inside builder(), next to the scan state it updates, and works on the bytes
// directly. finish() runs once: it lays out the index in steps that sit below builder(), in the
// order it calls them (sortFolders, findSubtreeEnds, makeItems, nameFolders, placeFiles).

import { FORMAT } from "./format.ts";
import { hashBackwards, Interner } from "./intern.ts";
import { latin1Decoder } from "./text.ts";
import type { Built } from "./types.ts";
import { Uint32List } from "./u32.ts";

/**
 * The key folders are sorted by: the path with every "/" turned into "\x01", which sorts below
 * every character a name can hold. A folder then sorts directly before everything inside it, so a
 * folder's whole subtree is one contiguous range of folder ids. builder() sorts the folders by this
 * key, and findFolder() binary-searches them with it, so both must use the same function.
 */
export const folderSortKey = (path: string) => path.replaceAll("/", "\x01");

/**
 * A streaming index builder: call push() with each downloaded chunk of files.exported.txt (as
 * bytes, split anywhere), then finish() once to get the Built index.
 */
export function builder() {
  // Folders get ids in the order they are first seen; finish() renumbers them in sorted order.
  // Folder 0 is the patch root, whose path is ''. Folder paths start with "/" ('/game/assets').
  const folderIdByPath = new Map([["", 0]]);
  const folderPaths = [""];
  const folderParents = [0];
  const names = new Interner(20);

  // One entry per file, in list order: the (unsorted) id of its folder and the id of its name.
  const fileFolders = new Uint32List(1 << 20);
  const fileNames = new Uint32List(1 << 20);

  // The bytes after the last '\n' of the previous chunk: the start of a line not finished yet.
  let leftover = new Uint8Array(0);

  // The folder part of the previous line and its id. Files of a folder are listed together, so
  // most lines repeat the folder of the line before and can skip the Map lookup.
  let lastFolderBytes = new Uint8Array(512);
  let lastFolderLength = -1;
  let lastFolderId = 0;

  /** The id of folder `path`, adding it and, first, any of its ancestors that are new. */
  const folderId = (path: string): number => {
    let id = folderIdByPath.get(path);
    if (id === undefined) {
      const parentId = folderId(path.slice(0, path.lastIndexOf("/")));
      id = folderPaths.length;
      folderIdByPath.set(path, id);
      folderPaths.push(path);
      folderParents.push(parentId);
    }
    return id;
  };

  /** Adds the file on the line bytes[lineStart .. rawEnd), which has no '\n'. */
  const addLine = (bytes: Uint8Array, lineStart: number, rawEnd: number) => {
    // drop a '\r' (CRLF lists)
    const hasReturn = rawEnd > lineStart && bytes[rawEnd - 1] === 13;
    const lineEnd = hasReturn ? rawEnd - 1 : rawEnd;
    if (lineEnd <= lineStart) {
      return; // skip empty lines
    }

    // Walk back from the end to the last "/" (47), hashing the name on the way (FNV-1a, as
    // hashBackwards() does). Afterwards `slash` is at that "/", or before the line for a file in
    // the patch root.
    let slash = lineEnd - 1;
    let nameHash = 0x811c9dc5;
    for (let byte: number; slash >= lineStart && (byte = bytes[slash]) !== 47; slash--) {
      nameHash = Math.imul(nameHash ^ byte, 0x01000193);
    }
    const folderLength = slash < lineStart ? 0 : slash - lineStart;

    // Look the folder up only when it differs from the previous line's.
    let sameFolder = folderLength === lastFolderLength;
    for (let i = 0; sameFolder && i < folderLength; i++) {
      sameFolder = lastFolderBytes[i] === bytes[lineStart + i];
    }
    if (!sameFolder) {
      if (folderLength > lastFolderBytes.length) {
        lastFolderBytes = new Uint8Array(folderLength * 2);
      }
      lastFolderBytes.set(bytes.subarray(lineStart, lineStart + folderLength));
      lastFolderLength = folderLength;
      lastFolderId = folderId(
        folderLength
          ? `/${latin1Decoder.decode(bytes.subarray(lineStart, lineStart + folderLength))}`
          : "",
      );
    }

    fileFolders.push(lastFolderId);
    fileNames.push(names.id(bytes, slash + 1, lineEnd, nameHash >>> 0));
  };

  return {
    /** Adds the complete lines in `chunk` and keeps any unfinished last line for the next one. */
    push(chunk: Uint8Array) {
      let bytes = chunk;
      if (leftover.length) {
        bytes = new Uint8Array(leftover.length + chunk.length);
        bytes.set(leftover);
        bytes.set(chunk, leftover.length);
      }
      let lineStart = 0;
      for (let lineEnd = bytes.indexOf(10); lineEnd >= 0; lineEnd = bytes.indexOf(10, lineStart)) {
        addLine(bytes, lineStart, lineEnd);
        lineStart = lineEnd + 1;
      }
      leftover = bytes.slice(lineStart);
    },

    /** Adds a last line without '\n', if any, and lays out the finished index. */
    finish(): Built {
      if (leftover.length) {
        addLine(leftover, 0, leftover.length);
      }

      const folders = sortFolders(folderPaths, folderParents);
      const subtreeEnd = findSubtreeEnds(folders);
      const items = makeItems(folders.count + fileFolders.length);
      nameFolders(items, folders, names);
      const fileStart = placeFiles(items, folders, { fileFolders, fileNames });

      return {
        v: FORMAT,
        dirs: folders.paths.join("\n"),
        names: names.text(),
        nameOff: names.offsets.done(),
        nDirs: folders.count,
        dirEnd: subtreeEnd,
        fileStart,
        itemParent: items.itemParent,
        itemName: items.itemName,
      };
    },
  };
}

/** The name id of the root, which has no name. */
const NO_NAME = 0xffffffff;

/**
 * The folders sorted by folderSortKey(), and the way between the ids the scan gave them (old ids,
 * in the order first seen) and their sorted ids.
 */
interface SortedFolders {
  count: number;
  /** The folder paths in sorted order. */
  paths: string[];
  /** sortedToOld[sortedId]: the folder's old id. */
  sortedToOld: number[];
  /** oldToSorted[oldId]: the folder's sorted id. */
  oldToSorted: Uint32Array;
  /** oldParents[oldId]: the old id of the folder's parent (0 for the root itself). */
  oldParents: number[];
}

/**
 * The item arrays (the Built interface's itemParent and itemName): items 0 .. folderCount - 1 are
 * the folders in sorted order, and the files follow, grouped by folder in that same order.
 */
interface Items {
  itemParent: Uint32Array;
  itemName: Uint32Array;
}

/** The files as the scan listed them: per file, the old id of its folder and the id of its name. */
interface ScannedFiles {
  fileFolders: Uint32List;
  fileNames: Uint32List;
}

/**
 * Sorts the folders by folderSortKey(), so that each subtree is a contiguous id range. The old id
 * is appended to each key after a "\0" (below every key character) to recover it.
 */
function sortFolders(folderPaths: string[], folderParents: number[]): SortedFolders {
  const count = folderPaths.length;
  const sortedToOld = folderPaths
    .map((path, i) => `${folderSortKey(path)}\0${i}`)
    .sort()
    .map((key) => Number(key.slice(key.lastIndexOf("\0") + 1)));
  const oldToSorted = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    oldToSorted[sortedToOld[i]] = i;
  }
  const paths = sortedToOld.map((oldId) => folderPaths[oldId]);
  return { count, paths, sortedToOld, oldToSorted, oldParents: folderParents };
}

/**
 * subtreeEnd[folder]: one past the last folder in its subtree. Each folder starts as its own end;
 * going from the last folder to the first, every folder then pushes its end up to its parent,
 * which always sorts before it.
 */
function findSubtreeEnds({ count, sortedToOld, oldToSorted, oldParents }: SortedFolders) {
  const subtreeEnd = new Uint32Array(count);
  for (let folder = 0; folder < count; folder++) {
    subtreeEnd[folder] = folder + 1;
  }
  for (let folder = count - 1; folder > 0; folder--) {
    const parent = oldToSorted[oldParents[sortedToOld[folder]]];
    if (subtreeEnd[folder] > subtreeEnd[parent]) {
      subtreeEnd[parent] = subtreeEnd[folder];
    }
  }
  return subtreeEnd;
}

/** Empty item arrays for `itemCount` items. */
function makeItems(itemCount: number): Items {
  return { itemParent: new Uint32Array(itemCount), itemName: new Uint32Array(itemCount) };
}

/**
 * Fills in the folder items: each folder's parent and name. A folder's name is the part of its
 * path after the last "/", interned like file names so a query finds folders and files by name
 * the same way. The root has no name (NO_NAME).
 */
function nameFolders(
  { itemParent, itemName }: Items,
  { count, paths, sortedToOld, oldToSorted, oldParents }: SortedFolders,
  names: Interner,
) {
  itemName[0] = NO_NAME;
  const nameBytes = new Uint8Array(512);
  for (let folder = 1; folder < count; folder++) {
    const path = paths[folder];
    itemParent[folder] = oldToSorted[oldParents[sortedToOld[folder]]];
    let nameLength = 0;
    for (let i = path.lastIndexOf("/") + 1; i < path.length; i++) {
      nameBytes[nameLength] = path.charCodeAt(i);
      nameLength++;
    }
    itemName[folder] = names.id(nameBytes, 0, nameLength, hashBackwards(nameBytes, 0, nameLength));
  }
}

/**
 * Fills in the file items, grouped by folder, and returns fileStart: each folder's first file.
 * A counting sort of the files by their folder's sorted id: fileStart[folder + 1] first counts the
 * files in each folder, and the running sum then turns it into each folder's first file.
 */
function placeFiles(
  { itemParent, itemName }: Items,
  { count: folderCount, oldToSorted }: SortedFolders,
  { fileFolders, fileNames }: ScannedFiles,
) {
  const fileCount = fileFolders.length;
  const fileStart = new Uint32Array(folderCount + 1);
  const fileFolderIds = fileFolders.array;
  const fileNameIds = fileNames.array;
  for (let file = 0; file < fileCount; file++) {
    fileStart[oldToSorted[fileFolderIds[file]] + 1]++;
  }
  for (let folder = 0; folder < folderCount; folder++) {
    fileStart[folder + 1] += fileStart[folder];
  }

  const nextFileSlot = fileStart.slice(0, folderCount);
  for (let file = 0; file < fileCount; file++) {
    const folder = oldToSorted[fileFolderIds[file]];
    const item = folderCount + nextFileSlot[folder];
    nextFileSlot[folder]++;
    itemParent[item] = folder;
    itemName[item] = fileNameIds[file];
  }
  return fileStart;
}
