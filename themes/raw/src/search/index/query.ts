// query(): the ranked name search. It matches the query's last term against item *names*, so
// "characters" finds the folder rather than the half million files below it, and ranks the
// matches. The shipped worker uses pathQuery() instead; query() is kept for bench/ and compare.ts.
//
// The result buckets: bucket tier * 2 + kind, where kind is 0 for folders and 1 for files and the
// tier is how well the name matched (see tierOf below). Results are read bucket by bucket, so
// better tiers come first, folders before files within a tier, and items in id (tree) order.
import type { Index, QueryResult } from './types.ts'
import { escapeRegExp, findFolder, longestToken, entryAt, path, namesWithToken } from './lookup.ts'
import { isTokenByte } from './text.ts'

/**
 * Searches the names of the items in `scope`.
 * @param queryText Space-separated terms that must all match. The last one must match the item's
 *   name, the others anywhere in its path. "a/b" finds items whose name starts with "b" in a folder
 *   whose path ends with "a". "*" is a wildcard.
 * @param scope A folder inside the patch ('/game/assets'), or '' for the whole patch.
 * @param limit The most results per bucket and in total.
 * @param regex When true, `queryText` is a regular expression tested against each item's path.
 * @returns The matching paths ranked exact name > exact name before an extension > name prefix >
 *   word start > any substring; folders before files, then tree order.
 */
export function query(
  index: Index,
  queryText: string,
  scope = '',
  limit = 300,
  regex = false,
): QueryResult {
  const startTime = performance.now()
  const {
    dirs: folderPaths,
    names: namesText,
    nameOff: nameOffsets,
    nDirs: folderCount,
    dirEnd: subtreeEnd,
    fileStart,
    itemParent,
    itemName,
    nameStart,
    nameItems,
  } = index
  const scopeFolder = scope ? findFolder(folderPaths, scope) : 0
  if (scopeFolder < 0) return { total: 0, paths: [], durationMs: 0 }

  // The scope's subtree: folders firstFolder .. endFolder - 1, and their files, which are the item
  // range firstFile .. endFile - 1.
  const firstFolder = scopeFolder
  const endFolder = subtreeEnd[scopeFolder]
  const scoped = scopeFolder > 0
  const firstFile = folderCount + fileStart[firstFolder]
  const endFile = folderCount + fileStart[endFolder]
  const buckets = Array.from({ length: 10 }, (): number[] => [])
  let total = 0
  const nameText = (name: number) => namesText.slice(nameOffsets[name], nameOffsets[name + 1] - 1)

  /** Calls `visit` for every item strictly inside the scope: its subfolders, then all its files. */
  const forEachInScope = (visit: (item: number) => void) => {
    for (let item = firstFolder + 1; item < endFolder; item++) visit(item)
    for (let item = firstFile; item < endFile; item++) visit(item)
  }

  /** The result: the buckets' items in order, as paths, up to `limit`. */
  const finish = (error?: string): QueryResult => {
    const paths: string[] = []
    for (const bucket of buckets)
      for (const item of bucket) if (paths.length < limit) paths.push(path(index, item))
    return { total, paths, durationMs: performance.now() - startTime, error }
  }

  queryText = queryText.trim().toLowerCase()
  if (!queryText) return finish()

  if (regex) {
    let expression: RegExp
    try {
      expression = new RegExp(queryText)
    } catch (error) {
      return finish((error as Error).message)
    }
    // Each folder's path relative to the patch, built on first use.
    const folderPrefix: string[] = []
    forEachInScope(item => {
      let itemPath: string
      if (item < folderCount) {
        itemPath = `${folderPaths[item].slice(1)}/`
      } else {
        const parentPath = (folderPrefix[itemParent[item]] ??=
          folderPaths[itemParent[item]].slice(1))
        itemPath = `${parentPath}/${nameText(itemName[item])}`
      }
      if (!expression.test(itemPath)) return
      total++
      const bucket = buckets[item < folderCount ? 0 : 1]
      if (bucket.length < limit) bucket.push(item)
    })
    return finish()
  }

  // Split the query: the last term ("main") is matched against names, and when it holds a "/",
  // its part before the last "/" must end the parent folder's path and the part after it must
  // start the name.
  const terms = queryText.split(/\s+/)
  const mainTerm = terms.pop() as string
  const lastSlash = mainTerm.lastIndexOf('/')
  const folderSuffix = lastSlash < 0 ? '' : mainTerm.slice(0, lastSlash)
  const nameTerm = mainTerm.slice(lastSlash + 1)
  const prefixOnly = lastSlash >= 0
  const isGlob = nameTerm.includes('*')
  const globPattern = isGlob ? new RegExp(nameTerm.split('*').map(escapeRegExp).join('.*')) : null
  const token = longestToken(nameTerm)
  const isPureToken = !isGlob && token === nameTerm // the name term is a single run of 0-9 and a-z

  // The other terms, at most 8 (one bit each). folderMisses[folder] has bit k set when term k is
  // not in that folder's path, so for an item in that folder, term k must be in its name instead.
  let folderMisses: Uint8Array | null = null
  if (terms.length) {
    folderMisses = new Uint8Array(folderCount)
    for (let folder = firstFolder; folder < endFolder; folder++) {
      let misses = 0
      for (let term = 0; term < terms.length && term < 8; term++)
        if (!folderPaths[folder].includes(terms[term])) misses |= 1 << term
      folderMisses[folder] = misses
    }
  }

  // For each other term that is a single token (longer than one character), the names that contain
  // it, found through the dictionary; null for the rest, which are tested on the name text.
  const termNameMarks = terms
    .slice(0, 8)
    .map(term =>
      longestToken(term) === term && term.length > 1 ? namesWithToken(index, term) : null,
    )

  /** The bit mask of the other terms that name `name` does not contain. */
  const nameMisses = (name: number) => {
    let misses = 0
    let text: string | undefined
    for (let term = 0; term < termNameMarks.length; term++) {
      if (
        termNameMarks[term]
          ? !termNameMarks[term]![name]
          : !(text ??= nameText(name)).includes(terms[term])
      )
        misses |= 1 << term
    }
    return misses
  }

  /**
   * Where the name term matches inside name `name`, or -1. `containsToken`: the name is known to
   * contain the token, so for a pure token one indexOf in the names text from the name's start
   * finds it (it is a match only if it ends inside that name, before its '\n').
   */
  const matchPosition = (name: number, containsToken?: boolean) => {
    if (isPureToken && containsToken) {
      const position = namesText.indexOf(nameTerm, nameOffsets[name])
      return position >= 0 && position + nameTerm.length < nameOffsets[name + 1]
        ? position - nameOffsets[name]
        : -1
    }
    const text = nameText(name)
    if (!isGlob) return text.indexOf(nameTerm)
    const match = globPattern!.exec(text)
    return match ? match.index : -1
  }

  /**
   * The rank of a match at `position` in name `name`: 0 the whole name, 1 the name before its
   * extension (a "." follows; not for globs), 2 a prefix, 3 the start of a word (a character
   * other than 0-9 and a-z before it), 4 anywhere else.
   */
  const tierOf = (name: number, position: number) => {
    const length = nameOffsets[name + 1] - nameOffsets[name] - 1
    if (length === nameTerm.length) return 0
    if (position === 0)
      return namesText.charCodeAt(nameOffsets[name] + nameTerm.length) === 46 && !isGlob ? 1 : 2
    return isTokenByte[namesText.charCodeAt(nameOffsets[name] + position - 1)] ? 4 : 3
  }

  /** Counts item `item` as a match of rank `tier`, keeping it if its bucket has room. */
  const addMatch = (item: number, tier: number) => {
    total++
    const bucket = buckets[tier * 2 + (item < folderCount ? 0 : 1)]
    if (bucket.length < limit) bucket.push(item)
  }

  // Name `name` matched with rank `tier`: add the items with that name that pass the filters.
  const filtered = scoped || folderMisses
  const addNameMatch = (name: number, tier: number) => {
    if (prefixOnly && tier > 2) return
    const firstEntry = nameStart[name]
    const endEntry = nameStart[name + 1]
    if (!filtered) {
      // Every item with the name counts. The folders come first, so once a file finds its bucket
      // full, so are the rest of the files.
      total += endEntry - firstEntry
      for (let entry = firstEntry; entry < endEntry; entry++) {
        const item = nameItems[entry]
        const bucket = buckets[tier * 2 + (item < folderCount ? 0 : 1)]
        if (bucket.length < limit) bucket.push(item)
        else if (item >= folderCount) break
      }
      return
    }
    let misses = -1 // nameMisses(name), worked out the first time it is needed
    for (let entry = firstEntry; entry < endEntry; entry++) {
      const item = nameItems[entry]
      const parent = itemParent[item]
      if (parent < firstFolder || parent >= endFolder) continue
      if (folderMisses?.[parent]) {
        if (misses < 0) misses = nameMisses(name)
        if (folderMisses[parent] & misses) continue
      }
      addMatch(item, tier)
    }
  }

  // "folder/name": the children of every folder whose path ends with the folder part.
  if (folderSuffix) {
    for (let folder = firstFolder; folder < endFolder; folder++) {
      if (!folderPaths[folder].endsWith(folderSuffix)) continue
      const tryChild = (item: number) => {
        const name = itemName[item]
        if (
          !namesText.startsWith(nameTerm, nameOffsets[name]) ||
          (isGlob && matchPosition(name) !== 0)
        )
          return
        if (folderMisses && folderMisses[folder] & nameMisses(name)) return
        addMatch(item, tierOf(name, 0))
      }
      // Subfolders: jumping from each to the end of its subtree visits only direct children.
      for (let child = folder + 1; child < subtreeEnd[folder]; child = subtreeEnd[child])
        tryChild(child)
      for (
        let item = folderCount + fileStart[folder];
        item < folderCount + fileStart[folder + 1];
        item++
      )
        tryChild(item)
    }
    return finish()
  }

  const scopeSize = endFolder - firstFolder + endFile - firstFile
  if (scoped && (scopeSize < 30000 || token.length < 2)) {
    // A small scope: testing every item in it is quicker than going through the dictionary.
    forEachInScope(item => {
      const name = itemName[item]
      const position = matchPosition(name)
      if (position < 0 || (prefixOnly && position)) return
      if (folderMisses && folderMisses[itemParent[item]] & nameMisses(name)) return
      addMatch(item, tierOf(name, position))
    })
    return finish()
  }

  if (token.length >= 2) {
    // Dictionary scan: the dictionary tokens that contain `token`, and the union of their names.
    // Tokens equal to it are taken first, then tokens starting with it, then the rest, so each name
    // is ranked by its best occurrence the first time it comes up, without searching inside it.
    const { dict, tokOff, postStart, post, stamp } = index
    const tokenClasses: number[][] = [[], [], []]
    for (let position = dict.indexOf(token); position >= 0; ) {
      const tokenId = entryAt(tokOff, position)
      tokenClasses[
        tokOff[tokenId + 1] - 1 - tokOff[tokenId] === token.length
          ? 0 // the whole token
          : position === tokOff[tokenId]
            ? 1 // the token's start
            : 2 // inside the token
      ].push(tokenId)
      position = dict.indexOf(token, tokOff[tokenId + 1])
    }

    // stamp[name] === generation marks a name already handled in this query; a new generation
    // number per query avoids clearing the array.
    const generation = ++index.generation
    const termLength = nameTerm.length
    const firstCharCode = nameTerm.charCodeAt(0)
    const startsWithTerm = (name: number) =>
      namesText.charCodeAt(nameOffsets[name]) === firstCharCode &&
      namesText.startsWith(nameTerm, nameOffsets[name])
    for (let tokenClass = 0; tokenClass < 3; tokenClass++) {
      for (const tokenId of tokenClasses[tokenClass]) {
        for (let postIndex = postStart[tokenId]; postIndex < postStart[tokenId + 1]; postIndex++) {
          const name = post[postIndex]
          if (stamp[name] === generation) continue
          stamp[name] = generation
          if (!isPureToken) {
            // The token is only part of the name term: find and rank the whole term.
            const position = matchPosition(name, true)
            if (position >= 0) addNameMatch(name, tierOf(name, position))
          } else if (tokenClass === 0) {
            // The name holds the term as a whole token: the name itself (0), the name before
            // its "." extension (1), a prefix (2), or a later word (3).
            addNameMatch(
              name,
              nameOffsets[name + 1] - nameOffsets[name] - 1 === termLength
                ? 0
                : startsWithTerm(name)
                  ? namesText.charCodeAt(nameOffsets[name] + termLength) === 46
                    ? 1
                    : 2
                  : 3,
            )
          }
          // A token starting with the term: a prefix of the name (2) or of a later word (3).
          // Otherwise the term is inside a token (4).
          else addNameMatch(name, tokenClass === 1 ? (startsWithTerm(name) ? 2 : 3) : 4)
        }
      }
    }
    return finish()
  }

  // One character searched over everything would match nearly everything: too broad to answer.
  if (nameTerm.length < 2 && !isGlob) return finish()
  if (isGlob) {
    for (let name = 0; name < nameOffsets.length - 1; name++) {
      const position = matchPosition(name)
      if (position >= 0) addNameMatch(name, tierOf(name, position))
    }
    return finish()
  }

  // A term with no 0-9 or a-z (such as "_."): search the names text directly.
  for (let position = namesText.indexOf(nameTerm); position >= 0; ) {
    const name = entryAt(nameOffsets, position)
    if (position + nameTerm.length < nameOffsets[name + 1])
      addNameMatch(name, tierOf(name, position - nameOffsets[name]))
    position = namesText.indexOf(nameTerm, nameOffsets[name + 1])
  }
  return finish()
}
