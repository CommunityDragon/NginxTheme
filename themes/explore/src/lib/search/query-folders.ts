// Folder hits of a query: dirs that match all terms, ranked by their own name.
import type { SegmentMatches } from "./query-dirs.ts";
import { folderKeys } from "./scan-dirs.ts";
import type { Index } from "./search-index.ts";
import { bnd } from "./text.ts";
import { SH, type Top } from "./top.ts";
import type { Glob, Term, U32 } from "./types.ts";

/** puts the ranking keys of the folder hits into top; returns how many there are */
export function folderHits(
  ix: Index,
  t: Term[],
  globs: Glob[],
  hitDirs: U32,
  sm: SegmentMatches,
  rankAll: number,
  hitRank: number,
  top: Top,
): number {
  const T = t.length;
  const { segBits, segTier, segPos } = sm;
  const dirSeg = ix.dirSeg;
  const segOff = ix.segOff;
  const sgs = ix.segStr;
  const own = ix.own;
  let dirs = 0;
  if (!globs.length && !t.some((x) => x.head && x.rank)) {
    folderKeys(hitDirs, dirSeg, segBits, segTier, segPos, segOff, ix.dirDepth, rankAll, T, top);
    dirs = hitDirs.length;
  } else if (!globs.length)
    for (const d of hitDirs) {
      const g = dirSeg[d];
      const m = segBits[g] & rankAll;
      let tier = 0;
      let pos = 63;
      for (let i = 0; i < T; i++) {
        const ti = t[i];
        if (!ti.rank) continue;
        if (m & (1 << i)) {
          tier += segTier[g * T + i];
          if (pos === 63) pos = segPos[g * T + i];
        } else if (ti.head && own[d] & hitRank & (1 << i)) {
          // the dir's own name is the tail (prefix match) or ends the head (suffix match)
          const sl = segOff[g + 1] - 1 - segOff[g];
          const x = ti.tail || ti.head.slice(ti.head.lastIndexOf("/", ti.head.length - 2) + 1, -1);
          const at = ti.tail ? 0 : sl - x.length;
          tier +=
            x.length === sl ? 0 : ti.tail ? 1 : bnd(sgs.charCodeAt(segOff[g] + at - 1)) ? 2 : 3;
          if (pos === 63) pos = Math.min(at, 62);
        } else tier += 4;
      }
      dirs++;
      const len = Math.min(segOff[g + 1] - 1 - segOff[g], 255);
      top.put(
        ((((tier * 32 + Math.min(ix.dirDepth[d], 31)) * 256 + len) * 64 + pos) * 2 + 1) * SH + d,
      );
    }
  return dirs;
}
