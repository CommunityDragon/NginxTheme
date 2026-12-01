// Matching the pieces of a "/" term (like "skins/ba") against the dir tree: which path segments
// match each piece, then which dirs have those segments under a dir the previous piece marked.
// Used by termDirs() in ./query-dirs.ts.
import type { Scope } from "./query-dirs.ts";
import type { Index } from "./search-index.ts";
import type { U32Array } from "./types.ts";

/** how a piece of a "/" term must match a segment: "suffix" ("…ins/"), "exact" or "prefix"
 *  ("/ba…") */
export type SegmentMatch = "suffix" | "exact" | "prefix";

/** Segments matching a piece of a "/" term (null: any segment). segmentText separates segments
 *  with "\n", so the newlines anchor the pattern. */
export function segmentsMatching(index: Index, part: string, how: SegmentMatch): number[] | null {
  if (!part) {
    return how === "exact" ? [] : null;
  }

  const segmentOffsets = index.segmentOffsets;
  const segmentText = index.segmentText;
  const matches: number[] = [];

  let pattern = `\n${part}`;
  if (how === "suffix") {
    pattern = `${part}\n`;
  } else if (how === "exact") {
    pattern = `\n${part}\n`;
  }

  const skip = how === "suffix" ? 0 : 1;
  let segment = 0;
  for (
    let found = segmentText.indexOf(pattern);
    found >= 0;
    found = segmentText.indexOf(pattern, found + 1)
  ) {
    const at = found + skip;
    while (segmentOffsets[segment + 1] <= at) {
      segment++;
    }
    matches.push(segment);
  }

  return matches;
}

/** one link of a "/" term's chain: the segments a dir must have (null = any) and, from the
 *  previous link, the dirs its parent must be one of */
export interface SegmentStep {
  segmentIds: number[] | null;
  parentMarks: Uint8Array | null;
}

/** Dirs in scope whose segment and parent fit `step`; returned as a mark array plus the list of
 *  marked dirs. */
export function dirsWithSegments(
  index: Index,
  scope: Scope,
  step: SegmentStep,
): [Uint8Array, U32Array] {
  const { firstDir, endDir, inScope } = scope;
  const { segmentIds, parentMarks } = step;

  const marked = new Uint8Array(index.dirCount);
  const dirParent = index.dirParent;
  const fits = (dir: number) =>
    (!parentMarks || parentMarks[dirParent[dir]]) && (!inScope || inScope[dir]);

  let markedList: U32Array;
  let count = 0;
  if (!segmentIds) {
    markedList = new Uint32Array(Math.max(0, endDir - firstDir));
    for (let dir = firstDir; dir < endDir; dir++) {
      if (fits(dir)) {
        marked[dir] = 1;
        markedList[count] = dir;
        count++;
      }
    }
    return [marked, markedList.subarray(0, count)];
  }

  const segmentStart = index.segmentDirStart;
  const dirsBySegment = index.dirsBySegment;
  let total = 0;
  for (const segment of segmentIds) {
    total += segmentStart[segment + 1] - segmentStart[segment];
  }

  markedList = new Uint32Array(total);
  for (const segment of segmentIds) {
    for (let k = segmentStart[segment]; k < segmentStart[segment + 1]; k++) {
      const dir = dirsBySegment[k];
      const inRange = dir >= firstDir && dir < endDir;
      if (inRange && !marked[dir] && fits(dir)) {
        marked[dir] = 1;
        markedList[count] = dir;
        count++;
      }
    }
  }

  return [marked, markedList.subarray(0, count)];
}
