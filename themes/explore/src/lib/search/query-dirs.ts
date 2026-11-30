// Directory side of a query: the scope, which dirs contain each term, and inheriting those
// matches down the tree into per-term candidate blocks.
import { dirPath } from "./query-hits.ts";
import { dirsWithSegments, segmentsMatching } from "./query-paths.ts";
import { inheritDirMatches, markOwnBlocks, orBit } from "./scan-dirs.ts";
import type { Index } from "./search-index.ts";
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

/** The dir and file ranges under `scopeDir` (0 = everything). */
export function scopeOf(index: Index, scopeDir: number): Scope {
  const dirCount = index.dirCount;
  const sorted = index.sorted;
  // scope: dirs (scopeDir, subEnd) and, when sorted, files [dirFirst, dirEnd)
  const scopeRoot = scopeDir;
  // (unsorted input: subtrees aren't contiguous, so fall back to a per-dir prefix test)
  const firstDir = sorted && scopeRoot ? scopeRoot + 1 : 1;
  const endDir = sorted && scopeRoot ? index.subtreeEndDir[scopeRoot] : dirCount;
  let firstFile = 0;
  let endFile = index.fileCount;
  let inScope: Uint8Array | null = null;
  if (scopeRoot) {
    if (sorted) {
      firstFile = index.dirFirst[scopeRoot];
      endFile = index.dirEnd[scopeRoot] || firstFile;
    } else {
      const dirPaths = index.dirPaths;
      const dirOffsets = index.dirOffsets;
      inScope = new Uint8Array(dirCount);
      const prefix = dirPath(index, scopeRoot, false);
      for (let dir = 0; dir < dirCount; dir++)
        inScope[dir] = +(dir !== scopeRoot && dirPaths.startsWith(prefix, dirOffsets[dir]));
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
  const { firstDir, endDir, inScope } = scope;
  const termCount = terms.length;
  const blockShift = index.params.bs;
  const headDirBits = index.headDirMatches;
  const segmentCount = index.segmentCount;
  const segmentOffsets = index.segmentOffsets;
  const segmentText = index.segmentText;
  const segmentTerms = new Uint32Array(segmentCount);
  const segmentTiers = new Uint8Array(segmentCount * termCount);
  const segmentPositions = new Uint8Array(segmentCount * termCount);
  // "/" terms with a tail: names can only match directly in a dir ending with the head
  // (blocks between that dir's first and last own file)
  let headBlocks: U32Array | null = null;
  const own = index.ownMatches;
  own.fill(0);
  const segmentStart = index.segmentDirStart;
  const dirsBySegment = index.dirsBySegment;
  for (let i = 0; i < termCount; i++) {
    const bit = 1 << i;
    const termText = terms[i].text;
    if (!terms[i].head) {
      let segment = 0;
      for (
        let found = segmentText.indexOf(termText);
        found >= 0;
        found = segmentText.indexOf(termText, segmentOffsets[segment + 1])
      ) {
        while (segmentOffsets[segment + 1] <= found) segment++;
        segmentTerms[segment] |= bit;
        const position = found - segmentOffsets[segment];
        segmentPositions[segment * termCount + i] = Math.min(position, 62);
        segmentTiers[segment * termCount + i] =
          position === 0
            ? termText.length === segmentOffsets[segment + 1] - 1 - segmentOffsets[segment]
              ? 0
              : 1
            : isWordBoundary(segmentText.charCodeAt(found - 1))
              ? 2
              : 3;
        for (let k = segmentStart[segment]; k < segmentStart[segment + 1]; k++) {
          const dir = dirsBySegment[k];
          if (dir >= firstDir && dir < endDir && (!inScope || inScope[dir])) own[dir] |= bit;
        }
      }
      continue;
    }
    const parts = terms[i].head.split("/");
    parts.pop();
    // endsWithHead: dir path ends with the head (its first part may end a longer segment)
    let endsWithHead: Uint8Array | null = null;
    let headDirList: U32Array | null = null;
    for (let k = 0; k < parts.length; k++)
      [endsWithHead, headDirList] = dirsWithSegments(
        index,
        segmentsMatching(index, parts[k], k ? 1 : 0),
        endsWithHead,
        firstDir,
        endDir,
        inScope,
      );
    if (!endsWithHead || !headDirList) continue;
    const tail = terms[i].tail;
    if (!tail) {
      orBit(own, headDirList, bit);
      continue;
    }
    if (index.sorted && !headBlocks) headBlocks = new Uint32Array(rowWords * termCount);
    orBit(headDirBits, headDirList, bit);
    if (headBlocks)
      markOwnBlocks(
        headBlocks,
        i * rowWords,
        headDirList,
        index.dirOwnFirst,
        index.dirOwnEnd,
        blockShift,
      );
    orBit(
      own,
      dirsWithSegments(
        index,
        segmentsMatching(index, tail, 2),
        endsWithHead,
        firstDir,
        endDir,
        inScope,
      )[1],
      bit,
    );
  }
  return {
    segmentTerms,
    segmentTiers,
    segmentPositions,
    headBlocks,
  };
}

/** Inherits index.ownMatches down the tree into index.dirMatches and fills anyDirMatch (and,
 *  sorted, allDirMatch); returns the folder hits (see inheritDirMatches() in ./scan-dirs.ts). */
export function inheritDirs(
  index: Index,
  termCount: number,
  scope: Scope,
  rowWords: number,
  anyDirMatch: U32Array,
  allDirMatch: U32Array,
  hitRank: number,
  allTerms: number,
): U32Array {
  const { firstDir, endDir, inScope } = scope;
  const own = index.ownMatches;
  const dirMatches = index.dirMatches;
  const blockShift = index.params.bs;
  if (index.sorted)
    return inheritDirMatches(
      own,
      dirMatches,
      index.subtreeEndDir,
      index.dirFirst,
      index.dirEnd,
      firstDir,
      endDir,
      termCount,
      blockShift,
      rowWords,
      anyDirMatch,
      allDirMatch,
      hitRank,
      allTerms,
    );
  // unsorted input: dirs aren't in preorder ranges, so walk them all (parents come first)
  const dirParent = index.dirParent;
  const hitDirList: number[] = [];
  for (let dir = firstDir; dir < endDir; dir++) {
    if (inScope && !inScope[dir]) continue;
    dirMatches[dir] = own[dir] | dirMatches[dirParent[dir]];
    if (own[dir] & hitRank && (dirMatches[dir] & allTerms) === allTerms) hitDirList.push(dir);
  }
  const hitDirs = Uint32Array.from(hitDirList);
  const fileDir = index.fileDir;
  const fileCount = index.fileCount;
  for (let file = 0; file < fileCount; file++) {
    const dirTerms = dirMatches[fileDir[file]];
    if (dirTerms)
      for (let i = 0; i < termCount; i++)
        if (dirTerms & (1 << i))
          anyDirMatch[i * rowWords + (file >> (blockShift + 5))] |=
            1 << ((file >> blockShift) & 31);
  }
  return hitDirs;
}
