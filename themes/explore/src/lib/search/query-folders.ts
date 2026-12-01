// Folder hits of a query: dirs that match all terms, ranked by their own name.
import type { SegmentMatches } from "./query-dirs.ts";
import { folderKeys } from "./scan-dirs.ts";
import type { Index } from "./search-index.ts";
import { TIER_FOLDER, TIER_INSIDE, TIER_START, TIER_WHOLE, TIER_WORD } from "./signature.ts";
import { isWordBoundary } from "./text.ts";
import { ID_SPAN, type Top } from "./top.ts";
import type { Glob, Term, U32Array } from "./types.ts";

/** what folderHits() ranks the folder hits by */
export interface FolderQuery {
  terms: Term[];
  globs: Glob[];
  /** the dirs that match every term, with their own name for at least one */
  hitDirs: U32Array;
  segmentMatches: SegmentMatches;
  /** the ranked terms' bits */
  rankAll: number;
  /** terms that make a folder a hit with its own name */
  hitRank: number;
}

/** a key's match position when no ranked term matches the name */
const NO_POSITION = 63;

/** Put the ranking keys of the folder hits into top; returns how many there are. */
export function folderHits(index: Index, query: FolderQuery, top: Top): number {
  const { terms, globs, hitDirs } = query;
  if (globs.length) {
    return 0;
  }
  const hasRankedPathTerm = terms.some((term) => term.head && term.rank);
  if (!hasRankedPathTerm) {
    folderKeys(index, query, top);
    return hitDirs.length;
  }
  for (const dir of hitDirs) {
    top.put(folderKey(index, query, dir));
  }
  return hitDirs.length;
}

/** a folder hit's key when "/" terms rank too: their own-name match is the tail (a prefix) or
 *  the head's last part (a suffix) */
function folderKey(index: Index, query: FolderQuery, dir: number): number {
  const { terms, rankAll, hitRank } = query;
  const { segmentTerms, segmentTiers, segmentPositions } = query.segmentMatches;
  const termCount = terms.length;
  const segmentOffsets = index.segmentOffsets;
  const segment = index.dirSegment[dir];
  const segmentLength = segmentOffsets[segment + 1] - 1 - segmentOffsets[segment];
  const nameTerms = segmentTerms[segment] & rankAll;

  let tier = 0;
  let position = NO_POSITION;
  for (let i = 0; i < termCount; i++) {
    const term = terms[i];
    if (!term.rank) {
      continue;
    }
    const ownNameIsPathTerm =
      term.head !== "" && (index.ownMatches[dir] & hitRank & (1 << i)) !== 0;
    if (nameTerms & (1 << i)) {
      tier += segmentTiers[segment * termCount + i];
      if (position === NO_POSITION) {
        position = segmentPositions[segment * termCount + i];
      }
    } else if (ownNameIsPathTerm) {
      // the dir's own name is the tail (prefix match) or ends the head (suffix match)
      const head = term.head;
      const ownName = term.tail || head.slice(head.lastIndexOf("/", head.length - 2) + 1, -1);
      const at = term.tail ? 0 : segmentLength - ownName.length;
      tier += ownNameTier(index, term, { segment, at, isWhole: ownName.length === segmentLength });
      if (position === NO_POSITION) {
        position = Math.min(at, 62);
      }
    } else {
      tier += TIER_FOLDER;
    }
  }

  const depth = Math.min(index.dirDepth[dir], 31);
  const nameLength = Math.min(segmentLength, 255);
  // the file key layout (see scan() in ./query-scan.ts) with the folder bit set
  const rank = (((tier * 32 + depth) * 256 + nameLength) * 64 + position) * 2 + 1;
  return rank * ID_SPAN + dir;
}

/** where a "/" term's own name sits in a dir's segment */
interface OwnNameMatch {
  segment: number;
  /** its offset in the segment */
  at: number;
  /** it is the whole segment */
  isWhole: boolean;
}

/** the tier of a "/" term's own-name match: the whole segment, the tail as the segment's start,
 *  or the head's last part ending the segment after a word boundary or inside a word */
function ownNameTier(index: Index, term: Term, match: OwnNameMatch): number {
  if (match.isWhole) {
    return TIER_WHOLE;
  }
  if (term.tail) {
    return TIER_START;
  }
  const before = index.segmentText.charCodeAt(index.segmentOffsets[match.segment] + match.at - 1);
  return isWordBoundary(before) ? TIER_WORD : TIER_INSIDE;
}
