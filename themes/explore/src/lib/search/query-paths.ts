// Matching the pieces of a "/" term (like "skins/ba") against the dir tree: which path segments
// match each piece, then which dirs have those segments under a dir the previous piece marked.
// Used by termDirs() in ./query-dirs.ts.
import type { Index } from "./search-index.ts";
import type { U32Array } from "./types.ts";

/** Segments matching a piece of a "/" term: 0 suffix ("…ins/"), 1 exact, 2 prefix ("/ba…").
 *  segmentText separates segments with "\n", so the newlines anchor the pattern. */
export function segmentsMatching(index: Index, part: string, how: 0 | 1 | 2): number[] | null {
  if (!part) return how === 1 ? [] : null;
  const segmentOffsets = index.segmentOffsets;
  const segmentText = index.segmentText;
  const matches: number[] = [];
  const pattern = how === 0 ? `${part}\n` : how === 1 ? `\n${part}\n` : `\n${part}`;
  const skip = how === 0 ? 0 : 1;
  let segment = 0;
  for (
    let found = segmentText.indexOf(pattern);
    found >= 0;
    found = segmentText.indexOf(pattern, found + 1)
  ) {
    const at = found + skip;
    while (segmentOffsets[segment + 1] <= at) segment++;
    matches.push(segment);
  }
  return matches;
}

/** Dirs in [firstDir, endDir) whose segment is in segmentIds (null = any) and, if given, whose
 *  parent is marked in parentMarks; returned as a mark array plus the list of marked dirs. */
export function dirsWithSegments(
  index: Index,
  segmentIds: number[] | null,
  parentMarks: Uint8Array | null,
  firstDir: number,
  endDir: number,
  inScope: Uint8Array | null,
): [Uint8Array, U32Array] {
  const marked = new Uint8Array(index.dirCount);
  const dirParent = index.dirParent;
  let markedList: U32Array;
  let count = 0;
  if (!segmentIds) {
    markedList = new Uint32Array(Math.max(0, endDir - firstDir));
    for (let dir = firstDir; dir < endDir; dir++)
      if ((!parentMarks || parentMarks[dirParent[dir]]) && (!inScope || inScope[dir])) {
        marked[dir] = 1;
        markedList[count++] = dir;
      }
    return [marked, markedList.subarray(0, count)];
  }
  const segmentStart = index.segmentDirStart;
  const dirsBySegment = index.dirsBySegment;
  let total = 0;
  for (const segment of segmentIds) total += segmentStart[segment + 1] - segmentStart[segment];
  markedList = new Uint32Array(total);
  for (const segment of segmentIds)
    for (let k = segmentStart[segment]; k < segmentStart[segment + 1]; k++) {
      const dir = dirsBySegment[k];
      if (
        dir >= firstDir &&
        dir < endDir &&
        !marked[dir] &&
        (!parentMarks || parentMarks[dirParent[dir]]) &&
        (!inScope || inScope[dir])
      ) {
        marked[dir] = 1;
        markedList[count++] = dir;
      }
    }
  return [marked, markedList.subarray(0, count)];
}
