// Lookups in an open Index that query() (query.ts) and pathQuery() (path-query.ts) share: an
// item's path, a folder by path, the entry of a '\n'-joined string list at an offset, and the names
// that contain a token. Also two small string helpers for building queries.
import type { Index } from './types.ts'
import { folderSortKey } from './build.ts'

/**
 * The path of item `item`, relative to the patch and without a leading "/": "game/assets/" for a
 * folder (with a trailing "/"), "game/assets/ahri.bin" for a file.
 */
export function path(index: Index, item: number): string {
  if (item < index.nDirs) return `${index.dirs[item].slice(1)}/`
  const name = index.itemName[item]
  const folderPath = index.dirs[index.itemParent[item]]
  const fileName = index.names.slice(index.nameOff[name], index.nameOff[name + 1] - 1)
  // The folder paths start with "/", which is dropped from the result.
  return `${folderPath}/${fileName}`.slice(1)
}

/**
 * The id of the folder with path `folderPath` ('/game/assets'), or -1 if there is none. A binary
 * search: the folders are sorted by folderSortKey(), the order builder() gave them.
 */
export function findFolder(folderPaths: string[], folderPath: string) {
  let low = 0
  let high = folderPaths.length
  const key = folderSortKey(folderPath)
  while (low < high) {
    const middle = (low + high) >> 1
    if (folderSortKey(folderPaths[middle]) < key) low = middle + 1
    else high = middle
  }
  return folderPaths[low] === folderPath ? low : -1
}

/**
 * Which entry of a '\n'-joined string list the character at `position` belongs to: the index of
 * the last offset that is <= `position`, by binary search. `offsets` are the entries' start
 * offsets plus a final end offset (nameOff, tokOff).
 */
export function entryAt(offsets: Uint32Array, position: number) {
  let low = 0
  let high = offsets.length - 2
  while (low < high) {
    const middle = (low + high + 1) >> 1
    if (offsets[middle] <= position) low = middle
    else high = middle - 1
  }
  return low
}

/**
 * Marks of the names that contain token text `token` (a run of 0-9 and a-z): a Uint8Array by name
 * id, 1 for each name in the posting list of any dictionary token that contains `token`. Scanning
 * the small token dictionary is far cheaper than scanning every name.
 */
export function namesWithToken(index: Index, token: string) {
  const { dict, tokOff, postStart, post } = index
  const marks = new Uint8Array(tokOff.length ? index.nameOff.length - 1 : 0)
  for (let position = dict.indexOf(token); position >= 0; ) {
    const tokenId = entryAt(tokOff, position)
    for (let postIndex = postStart[tokenId]; postIndex < postStart[tokenId + 1]; postIndex++)
      marks[post[postIndex]] = 1
    // Continue after this dictionary token: one match per token is enough.
    position = dict.indexOf(token, tokOff[tokenId + 1])
  }
  return marks
}

/** `text` with the regular-expression special characters escaped, except "*" (the wildcard). */
export const escapeRegExp = (text: string) => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&')

/** The longest run of 0-9 and a-z in `text` (the first one if several are equally long). */
export const longestToken = (text: string) =>
  text
    .split(/[^a-z0-9]+/)
    .reduce((longest, run) => (run.length > longest.length ? run : longest), '')
