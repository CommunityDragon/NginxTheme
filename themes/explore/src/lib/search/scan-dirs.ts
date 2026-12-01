// Hot loops of a query over the dir tree: inheriting term matches down it, folder ranking keys,
// and dir lists to bitsets. prepare() in ./query.ts strings them together.
// They are small standalone functions on typed arrays: V8 optimizes (and, when a new query
// shape deopts one, re-optimizes) each of them quickly and independently.

import type { Scope } from "./query-dirs.ts";
import type { FolderQuery } from "./query-folders.ts";
import type { Index } from "./search-index.ts";
import { TIER_FOLDER } from "./signature.ts";
import { ID_SPAN, type Top } from "./top.ts";
import type { U8Array, U32Array } from "./types.ts";

/** a key's match position when no ranked term matches the name */
const NO_POSITION = 63;

/** per term, a row of rowWords words of block bits: blocks with a file under a dir that
 *  contains the term (anyDirMatch) and blocks with only such files (allDirMatch) */
export interface DirRows {
  termCount: number;
  rowWords: number;
  anyDirMatch: U32Array;
  allDirMatch: U32Array;
  /** terms that make a folder a hit with its own name */
  hitRank: number;
  /** every term's bit */
  allTerms: number;
}

/** One preorder pass over the dirs in scope whose own name matches a term (ownMatches[dir] != 0):
 *  every match is inherited by the whole subtree (a contiguous dir range) and, for the first
 *  matching ancestor, by its contiguous file range, which fills `rows`. Returns the dirs that
 *  match all terms with their own name (folder hits). */
export function inheritDirMatches(index: Index, scope: Scope, rows: DirRows): U32Array {
  const { firstDir, endDir } = scope;
  const { termCount, rowWords, anyDirMatch, allDirMatch, hitRank, allTerms } = rows;
  const ownMatches = index.ownMatches;
  const dirMatches = index.dirMatches;
  const subtreeEndDir = index.subtreeEndDir;
  const blockShift = index.params.bs;
  const blockSize = 1 << blockShift;

  const hits = new Uint32Array(Math.max(0, endDir - firstDir));
  let hitCount = 0;
  for (let dir = firstDir; dir < endDir; dir++) {
    const ownTerms = ownMatches[dir];
    if (!ownTerms) {
      continue;
    }

    const newTerms = ownTerms & ~dirMatches[dir];
    const firstFile = index.dirFirst[dir];
    const endFile = index.dirEnd[dir];
    if (newTerms) {
      for (let subDir = dir; subDir < subtreeEndDir[dir]; subDir++) {
        dirMatches[subDir] |= newTerms;
      }
    }

    if (newTerms && endFile > firstFile) {
      // blocks holding any of the files, and blocks holding only them
      const firstAnyBlock = firstFile >> blockShift;
      const endAnyBlock = ((endFile - 1) >> blockShift) + 1;
      const firstAllBlock = (firstFile + blockSize - 1) >> blockShift;
      const endAllBlock = endFile >> blockShift;
      for (let i = 0; i < termCount; i++) {
        if (newTerms & (1 << i)) {
          const rowBit = i * rowWords * 32;
          setBits(anyDirMatch, rowBit + firstAnyBlock, rowBit + endAnyBlock);
          setBits(allDirMatch, rowBit + firstAllBlock, rowBit + endAllBlock);
        }
      }
    }

    const matchesAll = (dirMatches[dir] & allTerms) === allTerms;
    if (ownTerms & hitRank && matchesAll) {
      hits[hitCount] = dir;
      hitCount++;
    }
  }

  return hits.subarray(0, hitCount);
}

/** sets bits [firstBit, endBit) of a bitset */
function setBits(bits: U32Array, firstBit: number, endBit: number) {
  for (let bit = firstBit; bit < endBit; bit++) {
    bits[bit >> 5] |= 1 << (bit & 31);
  }
}

/** Folder hits of plain terms: a dir's key only depends on its segment and its depth. */
export function folderKeys(index: Index, query: FolderQuery, top: Top): void {
  const { hitDirs, rankAll } = query;
  const { segmentTerms, segmentTiers, segmentPositions } = query.segmentMatches;
  const termCount = query.terms.length;
  const { dirSegment, segmentOffsets, dirDepth } = index;

  // per segment (computed on first use): tier, and length * 64 + position
  const segmentCount = segmentOffsets.length - 1;
  const tierBySegment = new Int16Array(segmentCount).fill(-1);
  const lengthAndPosition = new Uint16Array(segmentCount);
  for (let hitIndex = 0; hitIndex < hitDirs.length; hitIndex++) {
    const dir = hitDirs[hitIndex];
    const segment = dirSegment[dir];
    let tier = tierBySegment[segment];
    if (tier < 0) {
      const nameTerms = segmentTerms[segment] & rankAll;
      let position = NO_POSITION;
      tier = 0;
      for (let i = 0; i < termCount; i++) {
        const bit = 1 << i;
        if (!(rankAll & bit)) {
          continue;
        }
        if (!(nameTerms & bit)) {
          tier += TIER_FOLDER;
          continue;
        }
        tier += segmentTiers[segment * termCount + i];
        if (position === NO_POSITION) {
          position = segmentPositions[segment * termCount + i];
        }
      }

      tierBySegment[segment] = tier;
      const nameLength = segmentOffsets[segment + 1] - 1 - segmentOffsets[segment];
      lengthAndPosition[segment] = Math.min(nameLength, 255) * 64 + position;
    }

    // the file key layout (see scan() in ./query-scan.ts): 16384 = 256 * 64 makes room for
    // length * 64 + position, + 1 sets the folder bit
    const depth = Math.min(dirDepth[dir], 31);
    const rank = ((tier * 32 + depth) * 16384 + lengthAndPosition[segment]) * 2 + 1;
    top.put(rank * ID_SPAN + dir);
  }
}

/** marks[dir] |= bit for each dir in `dirs`. */
export function orBit(marks: U8Array | U32Array, dirs: U32Array, bit: number) {
  for (const dir of dirs) {
    marks[dir] |= bit;
  }
}

/** Marks, in a row of block bits, the blocks holding each listed dir's own files. */
export function markOwnBlocks(index: Index, dirs: U32Array, row: U32Array) {
  const blockShift = index.params.bs;
  for (const dir of dirs) {
    const firstFile = index.dirOwnFirst[dir];
    const endFile = index.dirOwnEnd[dir];
    if (endFile > firstFile) {
      setBits(row, firstFile >> blockShift, ((endFile - 1) >> blockShift) + 1);
    }
  }
}
