// Folder hits of a query: dirs that match all terms, ranked by their own name.
import type { SegmentMatches } from "./query-dirs.ts";
import { folderKeys } from "./scan-dirs.ts";
import type { Index } from "./search-index.ts";
import { isWordBoundary } from "./text.ts";
import { ID_SPAN, type Top } from "./top.ts";
import type { Glob, Term, U32Array } from "./types.ts";

/** Put the ranking keys of the folder hits into top; returns how many there are. */
export function folderHits(
  index: Index,
  terms: Term[],
  globs: Glob[],
  hitDirs: U32Array,
  segmentMatches: SegmentMatches,
  rankAll: number,
  hitRank: number,
  top: Top,
): number {
  const termCount = terms.length;
  const { segmentTerms, segmentTiers, segmentPositions } = segmentMatches;
  const dirSegment = index.dirSegment;
  const segmentOffsets = index.segmentOffsets;
  const segmentText = index.segmentText;
  const own = index.ownMatches;
  let dirs = 0;
  if (!globs.length && !terms.some((term) => term.head && term.rank)) {
    folderKeys(
      hitDirs,
      dirSegment,
      segmentTerms,
      segmentTiers,
      segmentPositions,
      segmentOffsets,
      index.dirDepth,
      rankAll,
      termCount,
      top,
    );
    dirs = hitDirs.length;
  } else if (!globs.length)
    for (const dir of hitDirs) {
      const segment = dirSegment[dir];
      const nameTerms = segmentTerms[segment] & rankAll;
      let tier = 0;
      let position = 63; // no ranked name match yet
      for (let i = 0; i < termCount; i++) {
        const term = terms[i];
        if (!term.rank) continue;
        if (nameTerms & (1 << i)) {
          tier += segmentTiers[segment * termCount + i];
          if (position === 63) position = segmentPositions[segment * termCount + i];
        } else if (term.head && own[dir] & hitRank & (1 << i)) {
          // the dir's own name is the tail (prefix match) or ends the head (suffix match)
          const segmentLength = segmentOffsets[segment + 1] - 1 - segmentOffsets[segment];
          const ownName =
            term.tail || term.head.slice(term.head.lastIndexOf("/", term.head.length - 2) + 1, -1);
          const at = term.tail ? 0 : segmentLength - ownName.length;
          tier +=
            ownName.length === segmentLength
              ? 0
              : term.tail
                ? 1
                : isWordBoundary(segmentText.charCodeAt(segmentOffsets[segment] + at - 1))
                  ? 2
                  : 3;
          if (position === 63) position = Math.min(at, 62);
        } else tier += 4;
      }
      dirs++;
      const nameLength = Math.min(segmentOffsets[segment + 1] - 1 - segmentOffsets[segment], 255);
      // the file key layout (see scan() in ./query-scan.ts) with the folder bit set
      top.put(
        ((((tier * 32 + Math.min(index.dirDepth[dir], 31)) * 256 + nameLength) * 64 + position) *
          2 +
          1) *
          ID_SPAN +
          dir,
      );
    }
  return dirs;
}
