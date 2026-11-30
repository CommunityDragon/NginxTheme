// Hot loops of a query over the dir tree: inheriting term matches down it, folder ranking keys,
// and dir lists to bitsets. prepare() in ./query.ts strings them together.
// They are small standalone functions on typed arrays: V8 optimizes (and, when a new query
// shape deopts one, re-optimizes) each of them quickly and independently.

import type { Top } from "./top.ts";
import type { U8Array, U32Array } from "./types.ts";

/** One preorder pass over the dirs whose own name matches a term (ownMatches[dir] != 0): every
 *  match is inherited by the whole subtree (a contiguous dir range) and, for the first matching
 *  ancestor, by its contiguous file range -> per term, blocks with a file under a matching dir
 *  (anyDirMatch) / with only such files (allDirMatch). Returns the dirs that match all terms
 *  with their own name (folder hits). */
export function inheritDirMatches(
  ownMatches: U32Array,
  dirMatches: U32Array,
  subEnd: U32Array,
  dirFirst: U32Array,
  dirEnd: U32Array,
  firstDir: number,
  endDir: number,
  termCount: number,
  blockShift: number,
  rowWords: number,
  anyDirMatch: U32Array,
  allDirMatch: U32Array,
  hitMask: number,
  allTerms: number,
): U32Array {
  const blockSize = 1 << blockShift;
  const hits = new Uint32Array(Math.max(0, endDir - firstDir));
  let hitCount = 0;
  for (let dir = firstDir; dir < endDir; dir++) {
    const ownTerms = ownMatches[dir];
    if (!ownTerms) continue;
    const newTerms = ownTerms & ~dirMatches[dir];
    if (newTerms) {
      for (let subDir = dir, subtreeEnd = subEnd[dir]; subDir < subtreeEnd; subDir++)
        dirMatches[subDir] |= newTerms;
      const firstFile = dirFirst[dir];
      const endFile = dirEnd[dir];
      if (endFile > firstFile)
        for (let i = 0; i < termCount; i++) {
          if (!(newTerms & (1 << i))) continue;
          const row = i * rowWords;
          for (
            let block = firstFile >> blockShift, blockEnd = ((endFile - 1) >> blockShift) + 1;
            block < blockEnd;
            block++
          )
            anyDirMatch[row + (block >> 5)] |= 1 << (block & 31);
          for (
            let block = (firstFile + blockSize - 1) >> blockShift, blockEnd = endFile >> blockShift;
            block < blockEnd;
            block++
          )
            allDirMatch[row + (block >> 5)] |= 1 << (block & 31);
        }
    }
    if (ownTerms & hitMask && (dirMatches[dir] & allTerms) === allTerms) hits[hitCount++] = dir;
  }
  return hits.subarray(0, hitCount);
}

/** Folder hits of plain terms: a dir's key only depends on its segment and its depth. */
export function folderKeys(
  hits: U32Array,
  dirSegment: U32Array,
  segmentTerms: U32Array,
  segmentTiers: U8Array,
  segmentPositions: U8Array,
  segmentOffsets: U32Array,
  dirDepth: U8Array,
  rankMask: number,
  termCount: number,
  top: Top,
): void {
  // per segment (computed on first use): tier, and length * 64 + position
  const segmentCount = segmentOffsets.length - 1;
  const tierBySegment = new Int16Array(segmentCount).fill(-1);
  const lengthAndPosition = new Uint16Array(segmentCount);
  for (let hitIndex = 0; hitIndex < hits.length; hitIndex++) {
    const dir = hits[hitIndex];
    const segment = dirSegment[dir];
    let tier = tierBySegment[segment];
    if (tier < 0) {
      const nameTerms = segmentTerms[segment] & rankMask;
      let position = 63; // no ranked name match yet
      tier = 0;
      for (let i = 0; i < termCount; i++) {
        const bit = 1 << i;
        if (!(rankMask & bit)) continue;
        if (nameTerms & bit) {
          tier += segmentTiers[segment * termCount + i];
          if (position === 63) position = segmentPositions[segment * termCount + i];
        } else tier += 4;
      }
      tierBySegment[segment] = tier;
      lengthAndPosition[segment] =
        Math.min(segmentOffsets[segment + 1] - 1 - segmentOffsets[segment], 255) * 64 + position;
    }
    // the file key layout (see scan() in ./query-scan.ts): 16384 = 256 * 64 makes room for
    // length * 64 + position, 4194304 is ID_SPAN, + 1 sets the folder bit
    top.put(
      (((tier * 32 + Math.min(dirDepth[dir], 31)) * 16384 + lengthAndPosition[segment]) * 2 + 1) *
        4194304 +
        dir,
    );
  }
}

/** marks[dir] |= bit for each dir in `dirs`. */
export function orBit(marks: U8Array | U32Array, dirs: U32Array, bit: number) {
  for (let k = 0; k < dirs.length; k++) marks[dirs[k]] |= bit;
}

/** Marks, in the bitset row at `rowStart`, the blocks holding each listed dir's own files. */
export function markOwnBlocks(
  rows: U32Array,
  rowStart: number,
  dirs: U32Array,
  ownFirst: U32Array,
  ownEnd: U32Array,
  blockShift: number,
) {
  for (let k = 0; k < dirs.length; k++) {
    const firstFile = ownFirst[dirs[k]];
    const endFile = ownEnd[dirs[k]];
    if (endFile <= firstFile) continue;
    for (
      let block = firstFile >> blockShift, blockEnd = ((endFile - 1) >> blockShift) + 1;
      block < blockEnd;
      block++
    )
      rows[rowStart + (block >> 5)] |= 1 << (block & 31);
  }
}
