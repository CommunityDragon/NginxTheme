// Directory side of a query: the scope, which dirs contain each term, and inheriting those
// matches down the tree into per-term candidate blocks.
import { dirPath } from "./query-hits.ts";
import { dirsWithSegments, segmentsMatching } from "./query-paths.ts";
import { type DirRows, inheritDirMatches, markOwnBlocks, orBit } from "./scan-dirs.ts";
import type { Index } from "./search-index.ts";
import { TIER_INSIDE, TIER_START, TIER_WHOLE, TIER_WORD } from "./signature.ts";
import { isWordBoundary } from "./text.ts";
import type { Term, U8Array, U32Array } from "./types.ts";

/** The dirs [firstDir, endDir) and files [firstFile, endFile) a query covers; inScope marks the
 *  dirs when the input isn't sorted. */
export interface Scope {
  firstDir: number;
  endDir: number;
  firstFile: number;
  endFile: number;
  inScope: Uint8Array | null;
}

/** Per segment and term: which terms a segment contains (bits), how well (tier) and where
 *  (position); headBlocks: per term, the blocks with own files of the dirs ending with a "/"
 *  term's head. */
export interface SegmentMatches {
  segmentTerms: U32Array;
  segmentTiers: U8Array;
  segmentPositions: U8Array;
  headBlocks: U32Array | null;
}

/** what termDirs() fills while it marks one term after the other */
interface TermMarking extends SegmentMatches {
  index: Index;
  scope: Scope;
  termCount: number;
  rowWords: number;
}

/** The dir and file ranges under `scopeDir` (0 = everything). */
export function scopeOf(index: Index, scopeDir: number): Scope {
  const dirCount = index.dirCount;
  const sorted = index.sorted;

  // scope: dirs (scopeDir, subEnd) and, when sorted, files [dirFirst, dirEnd)
  // (unsorted input: subtrees aren't contiguous, so fall back to a per-dir prefix test)
  const isSortedSubtree = sorted && scopeDir !== 0;
  const firstDir = isSortedSubtree ? scopeDir + 1 : 1;
  const endDir = isSortedSubtree ? index.subtreeEndDir[scopeDir] : dirCount;

  let firstFile = 0;
  let endFile = index.fileCount;
  let inScope: Uint8Array | null = null;
  if (scopeDir && sorted) {
    firstFile = index.dirFirst[scopeDir];
    endFile = index.dirEnd[scopeDir] || firstFile;
  } else if (scopeDir) {
    const dirPaths = index.dirPaths;
    const dirOffsets = index.dirOffsets;
    inScope = new Uint8Array(dirCount);
    const prefix = dirPath(index, scopeDir, false);
    for (let dir = 0; dir < dirCount; dir++) {
      const isUnder = dir !== scopeDir && dirPaths.startsWith(prefix, dirOffsets[dir]);
      inScope[dir] = isUnder ? 1 : 0;
    }
  }

  return { firstDir, endDir, firstFile, endFile, inScope };
}

/** Marks in index.ownMatches the dirs whose own name contains each term, and in
 *  index.headDirMatches the dirs ending with the head of a "/" term with a tail. Bit i of a mark
 *  stands for term i. */
export function termDirs(
  index: Index,
  terms: Term[],
  scope: Scope,
  rowWords: number,
): SegmentMatches {
  const termCount = terms.length;
  const segmentCount = index.segmentCount;
  const marking: TermMarking = {
    index,
    scope,
    termCount,
    rowWords,
    segmentTerms: new Uint32Array(segmentCount),
    segmentTiers: new Uint8Array(segmentCount * termCount),
    segmentPositions: new Uint8Array(segmentCount * termCount),
    headBlocks: null,
  };

  index.ownMatches.fill(0);
  for (let i = 0; i < termCount; i++) {
    if (terms[i].head) {
      markPathTerm(marking, terms[i], i);
    } else {
      markPlainTerm(marking, terms[i].text, i);
    }
  }

  const { segmentTerms, segmentTiers, segmentPositions, headBlocks } = marking;
  return { segmentTerms, segmentTiers, segmentPositions, headBlocks };
}

/** A term without "/": every segment containing it, with how well and where, and the dirs in
 *  scope named by those segments. */
function markPlainTerm(marking: TermMarking, termText: string, i: number) {
  const { index, termCount, segmentTerms, segmentTiers, segmentPositions } = marking;
  const { firstDir, endDir, inScope } = marking.scope;
  const bit = 1 << i;
  const own = index.ownMatches;
  const segmentOffsets = index.segmentOffsets;
  const segmentText = index.segmentText;
  const segmentStart = index.segmentDirStart;
  const dirsBySegment = index.dirsBySegment;

  let segment = 0;
  for (
    let found = segmentText.indexOf(termText);
    found >= 0;
    found = segmentText.indexOf(termText, segmentOffsets[segment + 1])
  ) {
    while (segmentOffsets[segment + 1] <= found) {
      segment++;
    }

    segmentTerms[segment] |= bit;
    const position = found - segmentOffsets[segment];
    segmentPositions[segment * termCount + i] = Math.min(position, 62);
    let tier = TIER_INSIDE;
    if (position === 0) {
      const segmentLength = segmentOffsets[segment + 1] - 1 - segmentOffsets[segment];
      tier = termText.length === segmentLength ? TIER_WHOLE : TIER_START;
    } else if (isWordBoundary(segmentText.charCodeAt(found - 1))) {
      tier = TIER_WORD;
    }
    segmentTiers[segment * termCount + i] = tier;

    for (let k = segmentStart[segment]; k < segmentStart[segment + 1]; k++) {
      const dir = dirsBySegment[k];
      const isInScope = dir >= firstDir && dir < endDir && (!inScope || inScope[dir]);
      if (isInScope) {
        own[dir] |= bit;
      }
    }
  }
}

/** A "/" term: chain its head's parts down the tree ("ins/x/" = a dir whose segment ends in
 *  "ins" with a child named "x"). Without a tail those dirs match by their own name; with one,
 *  their children starting with the tail do, and the files right in them are candidates. */
function markPathTerm(marking: TermMarking, term: Term, i: number) {
  const { index, scope, termCount, rowWords } = marking;
  const bit = 1 << i;
  const own = index.ownMatches;
  const parts = term.head.split("/");
  parts.pop();

  // endsWithHead: dir path ends with the head (its first part may end a longer segment)
  let endsWithHead: Uint8Array | null = null;
  let headDirList: U32Array | null = null;
  for (let k = 0; k < parts.length; k++) {
    const segmentIds = segmentsMatching(index, parts[k], k ? "exact" : "suffix");
    [endsWithHead, headDirList] = dirsWithSegments(index, scope, {
      segmentIds,
      parentMarks: endsWithHead,
    });
  }

  if (!endsWithHead || !headDirList) {
    return;
  }
  if (!term.tail) {
    orBit(own, headDirList, bit);
    return;
  }

  // names can only match directly in a dir ending with the head (blocks between that dir's
  // first and last own file)
  if (index.sorted && !marking.headBlocks) {
    marking.headBlocks = new Uint32Array(rowWords * termCount);
  }
  orBit(index.headDirMatches, headDirList, bit);
  if (marking.headBlocks) {
    const row = marking.headBlocks.subarray(i * rowWords, (i + 1) * rowWords);
    markOwnBlocks(index, headDirList, row);
  }

  const tailSegments = segmentsMatching(index, term.tail, "prefix");
  const [, tailDirs] = dirsWithSegments(index, scope, {
    segmentIds: tailSegments,
    parentMarks: endsWithHead,
  });
  orBit(own, tailDirs, bit);
}

/** Inherits index.ownMatches down the tree into index.dirMatches and fills anyDirMatch (and,
 *  sorted, allDirMatch); returns the folder hits (see inheritDirMatches() in ./scan-dirs.ts). */
export function inheritDirs(index: Index, scope: Scope, rows: DirRows): U32Array {
  if (index.sorted) {
    return inheritDirMatches(index, scope, rows);
  }
  return inheritUnsorted(index, scope, rows);
}

/** unsorted input: dirs aren't in preorder ranges, so walk them all (parents come first), then
 *  every file */
function inheritUnsorted(index: Index, scope: Scope, rows: DirRows): U32Array {
  const { firstDir, endDir, inScope } = scope;
  const { termCount, rowWords, anyDirMatch, hitRank, allTerms } = rows;
  const own = index.ownMatches;
  const dirMatches = index.dirMatches;
  const blockShift = index.params.bs;
  const dirParent = index.dirParent;

  const hitDirList: number[] = [];
  for (let dir = firstDir; dir < endDir; dir++) {
    if (inScope && !inScope[dir]) {
      continue;
    }
    dirMatches[dir] = own[dir] | dirMatches[dirParent[dir]];
    const isFolderHit = (own[dir] & hitRank) !== 0 && (dirMatches[dir] & allTerms) === allTerms;
    if (isFolderHit) {
      hitDirList.push(dir);
    }
  }

  const fileDir = index.fileDir;
  const fileCount = index.fileCount;
  for (let file = 0; file < fileCount; file++) {
    const dirTerms = dirMatches[fileDir[file]];
    if (!dirTerms) {
      continue;
    }
    for (let i = 0; i < termCount; i++) {
      if (dirTerms & (1 << i)) {
        anyDirMatch[i * rowWords + (file >> (blockShift + 5))] |= 1 << ((file >> blockShift) & 31);
      }
    }
  }

  return Uint32Array.from(hitDirList);
}
