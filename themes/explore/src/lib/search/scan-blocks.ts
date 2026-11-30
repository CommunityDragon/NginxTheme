// Hot loops of a query over blocks: signature tests, and sorting the candidates by the bound on
// their best key. prepare() in ./query.ts strings them together.
// They are small standalone functions on typed arrays: V8 optimizes (and, when a new query
// shape deopts one, re-optimizes) each of them quickly and independently.

import { START_HALF } from "./signature.ts";
import { CHAR_CLASS } from "./text.ts";
import type { Term, U16Array, U32Array } from "./types.ts";

/** Does the name at [start, end) of `names` end with every string in `endings`? */
export function endsWithAll(names: string, endings: string[], start: number, end: number): boolean {
  for (let k = 0; k < endings.length; k++) {
    const ending = endings[k];
    if (end - ending.length < start || !names.startsWith(ending, end - ending.length)) return false;
  }
  return true;
}

/** AND of the signature `columns` of the 32-block group at `groupBase`: bit b = block b has
 *  them all (all ones when `columns` is empty). */
export function andColumns(signature: U32Array, groupBase: number, columns: number[]): number {
  let mask = -1;
  for (let k = 0; k < columns.length && mask; k++) mask &= signature[groupBase + columns[k]];
  return mask;
}

/**
 * Signature test of blocks [firstBlock, endBlock), 32 at a time: fills passedBlocks with the
 * blocks that may hold a hit and passedBounds with a lower bound on their best key, and returns
 * their count. A bound is 21 bits: (min(tier, 127) * 8192 + blockMin) * 2 + (1 when no ranked
 * term can match a name in the block), where blockMin = depth * 256 + name length. Per-term rows
 * (anyDirMatch, allDirMatch, headBlocks) are `rowWords` words of block bits each.
 */
export function testSignatures(
  terms: Term[],
  signature: U32Array,
  groupWords: number,
  firstBlock: number,
  endBlock: number,
  previousBlocks: U32Array | null,
  anyDirMatch: U32Array,
  allDirMatch: U32Array,
  headBlocks: U32Array | null,
  rowWords: number,
  blockMin: U16Array,
  blockDeepMin: U16Array,
  nameMasks: U32Array,
  passedBlocks: U32Array,
  passedBounds: U32Array,
): number {
  const termCount = terms.length;
  const rankMask = terms.reduce((mask, term, i) => (term.rank ? mask | (1 << i) : mask), 0);
  const nameBits = new Int32Array(termCount);
  const startBits = new Int32Array(termCount);
  const deepStartBits = new Int32Array(termCount);
  const stemBits = new Int32Array(termCount);
  const wordBits = new Int32Array(termCount);
  let passedCount = 0;
  for (let group = firstBlock >> 5, groupEnd = (endBlock + 31) >> 5; group < groupEnd; group++) {
    let live = -1;
    if (group === firstBlock >> 5) live &= -1 << (firstBlock & 31);
    if (group === (endBlock - 1) >> 5 && endBlock & 31) live &= (1 << (endBlock & 31)) - 1;
    if (previousBlocks) live &= previousBlocks[group];
    const groupBase = group * groupWords;
    let allViaDirs = -1;
    for (let i = 0; i < termCount && live; i++) {
      const term = terms[i];
      let nameMatch = term.canMatchName ? andColumns(signature, groupBase, term.gramColumns) : 0;
      if (nameMatch && headBlocks && term.head) nameMatch &= headBlocks[i * rowWords + group];
      nameBits[i] = nameMatch;
      live &= nameMatch | anyDirMatch[i * rowWords + group];
      allViaDirs &= allDirMatch[i * rowWords + group];
    }
    if (!live) continue;
    for (let i = 0; i < termCount; i++) {
      const term = terms[i];
      if (!term.rank || !nameBits[i]) continue;
      // and the exact (start, first char) bigram, which is just the first char's class
      const firstCharBits = term.startColumns.length
        ? signature[groupBase + CHAR_CLASS[term.tail.charCodeAt(0) & 255]]
        : -1;
      startBits[i] =
        firstCharBits && andColumns(signature, groupBase, term.startColumns) & firstCharBits;
      deepStartBits[i] =
        firstCharBits &&
        andColumns(signature, groupBase + START_HALF, term.startColumns) & firstCharBits;
      stemBits[i] =
        startBits[i] | deepStartBits[i] && andColumns(signature, groupBase, term.stemColumns);
      let wordStartBits = 0;
      const wordColumns = term.wordColumns;
      if (!wordColumns || term.head) wordStartBits = -1;
      else
        for (let k = 0; k < wordColumns.length; k++)
          wordStartBits |= signature[groupBase + wordColumns[k]];
      wordBits[i] = wordStartBits;
    }
    while (live) {
      const bitIndex = 31 - Math.clz32(live & -live);
      live &= live - 1;
      const blockBit = 1 << bitIndex;
      const block = (group << 5) | bitIndex;
      let nameMask = 0;
      let tierBound = 0;
      let deepTierBound = 0;
      for (let i = 0; i < termCount; i++) {
        const term = terms[i];
        const nameHit = nameBits[i] & blockBit;
        if (nameHit) nameMask |= 1 << i;
        if (!term.rank) continue;
        // name tier bound: from the start/stem tables, else word start or inside a word
        if (!nameHit) {
          tierBound += 4;
          deepTierBound += 4;
          continue;
        }
        const otherTier = term.head ? 4 : wordBits[i] & blockBit ? 2 : 3;
        const startTier = stemBits[i] & blockBit ? 0 : 1;
        tierBound += startBits[i] & blockBit ? startTier : otherTier;
        deepTierBound += deepStartBits[i] & blockBit ? startTier : otherTier;
      }
      // bit 31: no name match is needed, every file matches every term through its folders
      nameMasks[block] = nameMask | (allViaDirs & blockBit && !nameMask ? 0x80000000 : 0);
      // + 1 bit: no ranked term can match a name here, so every hit has match position 63
      let bound = Math.min(tierBound, 127) * 8192 + blockMin[block];
      const deepMin = blockDeepMin[block];
      // the deeper names' bound counts only if there are any (0xffff = none)
      if (deepMin !== 0xffff)
        bound = Math.min(bound, Math.min(deepTierBound, 127) * 8192 + deepMin);
      passedBounds[passedCount] = bound * 2 + +!(nameMask & rankMask);
      passedBlocks[passedCount++] = block;
    }
  }
  return passedCount;
}

/** Stable 2-pass radix sort (11 bits per pass, 2048 buckets) of the blocks by their 21-bit
 *  bounds; ties keep block order. */
export function sortByBound(
  blocks: U32Array,
  bounds: U32Array,
  count: number,
): [U32Array, U32Array] {
  const sortedBlocks = new Uint32Array(count);
  const sortedBounds = new Uint32Array(count);
  const tempBlocks = new Uint32Array(count);
  const tempBounds = new Uint32Array(count);
  const counts = new Uint32Array(2049);
  for (let i = 0; i < count; i++) counts[(bounds[i] & 2047) + 1]++;
  for (let i = 1; i < 2049; i++) counts[i] += counts[i - 1];
  for (let i = 0; i < count; i++) {
    const slot = counts[bounds[i] & 2047]++;
    tempBlocks[slot] = blocks[i];
    tempBounds[slot] = bounds[i];
  }
  counts.fill(0);
  for (let i = 0; i < count; i++) counts[(tempBounds[i] >>> 11) + 1]++;
  for (let i = 1; i < 2049; i++) counts[i] += counts[i - 1];
  for (let i = 0; i < count; i++) {
    const slot = counts[tempBounds[i] >>> 11]++;
    sortedBlocks[slot] = tempBlocks[i];
    sortedBounds[slot] = tempBounds[i];
  }
  return [sortedBlocks, sortedBounds];
}
