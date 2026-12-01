// Lookups in an open Index for pathQuery() (path-query.ts): a folder by path, and the entry of a
// '\n'-joined string list at an offset. Also a string helper for building its patterns.
import { folderSortKey } from "./build.ts";

/**
 * The id of the folder with path `folderPath` ('/game/assets'), or -1 if there is none. A binary
 * search: the folders are sorted by folderSortKey(), the order builder() gave them.
 */
export function findFolder(folderPaths: string[], folderPath: string) {
  let low = 0;
  let high = folderPaths.length;
  const key = folderSortKey(folderPath);
  while (low < high) {
    const middle = (low + high) >> 1;
    if (folderSortKey(folderPaths[middle]) < key) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return folderPaths[low] === folderPath ? low : -1;
}

/**
 * Which entry of a '\n'-joined string list the character at `position` belongs to: the index of
 * the last offset that is <= `position`, by binary search. `offsets` are the entries' start
 * offsets plus a final end offset (nameOff).
 */
export function entryAt(offsets: Uint32Array, position: number) {
  let low = 0;
  let high = offsets.length - 2;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (offsets[middle] <= position) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

/** `text` with the regular-expression special characters escaped, except "*" (the wildcard). */
export const escapeRegExp = (text: string) => text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
