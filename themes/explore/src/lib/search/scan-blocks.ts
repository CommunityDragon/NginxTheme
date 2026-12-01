// Hot loops of a query over blocks: signature tests, and sorting the candidates by the bound on
// their best key. prepare() in ./query.ts strings them together.
// They are small standalone functions on typed arrays: V8 optimizes (and, when a new query
// shape deopts one, re-optimizes) each of them quickly and independently.

import type { Index } from "./search-index.ts";
import {
  START_HALF,
  TIER_FOLDER,
  TIER_INSIDE,
  TIER_START,
  TIER_WHOLE,
  TIER_WORD,
} from "./signature.ts";
import { CHAR_CLASS } from "./text.ts";
import type { Term, U32Array } from "./types.ts";

/** Does the name at [start, end) of `names` end with every string in `endings`? */
export function endsWithAll(names: string, endings: string[], start: number, end: number): boolean {
  for (let k = 0; k < endings.length; k++) {
    const ending = endings[k];
    if (end - ending.length < start || !names.startsWith(ending, end - ending.length)) {
      return false;
    }
  }
  return true;
}

/** AND of the signature `columns` of the 32-block group at `groupBase`: bit b = block b has
 *  them all (all ones when `columns` is empty). */
export function andColumns(signature: U32Array, groupBase: number, columns: number[]): number {
  let mask = -1;
  for (let k = 0; k < columns.length && mask; k++) {
    mask &= signature[groupBase + columns[k]];
  }
  return mask;
}

/** what testSignatures() reads besides the terms and the index, and the arrays it fills */
export interface SignatureTest {
  /** the blocks in scope: [firstBlock, endBlock) */
  firstBlock: number;
  endBlock: number;
  /** the previous query's passed blocks, when this query can only narrow them (bit per block) */
  previousBlocks: U32Array | null;
  /** words of block bits in each per-term row of the three below */
  rowWords: number;
  /** per term: blocks where some file's folder contains the term */
  anyDirMatch: U32Array;
  /** per term: blocks where every file's folder contains the term */
  allDirMatch: U32Array;
  /** per term with a head: blocks under a folder its head names (null without heads) */
  headBlocks: U32Array | null;
  /** out, per block: bit i = term i's name signature passed; bit 31 = no name match needed */
  nameMasks: U32Array;
  /** out: the passed blocks, in block order, and the lower bound on each one's best key */
  passedBlocks: U32Array;
  passedBounds: U32Array;
}

/** bit 31 of a name mask: every term matches every file of the block through its folders */
const ALL_VIA_FOLDERS = 0x80000000;
/** a bound's tier part is capped at 7 bits */
const MAX_TIER = 127;
/** blockDeepMin of a block whose files all sit at its smallest depth */
const NO_DEEPER_NAMES = 0xffff;

/**
 * Signature test of the blocks in scope, 32 at a time: fills passedBlocks with the blocks that
 * may hold a hit and passedBounds with a lower bound on their best key, and returns their count.
 * A bound is 21 bits: (min(tier, 127) * 8192 + blockMin) * 2 + (1 when no ranked term can match
 * a name in the block), where blockMin = depth * 256 + name length.
 */
export function testSignatures(terms: Term[], index: Index, test: SignatureTest): number {
  const { signatures, signatureBits: groupWords, blockMin, blockDeepMin } = index;
  const { firstBlock, endBlock, previousBlocks, rowWords, anyDirMatch, allDirMatch } = test;
  const { headBlocks, nameMasks, passedBlocks, passedBounds } = test;
  const termCount = terms.length;
  const rankMask = terms.reduce((mask, term, i) => (term.rank ? mask | (1 << i) : mask), 0);
  // per term, bit per block of the current group
  const nameBits = new Int32Array(termCount);
  const startBits = new Int32Array(termCount);
  const deepStartBits = new Int32Array(termCount);
  const stemBits = new Int32Array(termCount);
  const wordBits = new Int32Array(termCount);
  const firstGroup = firstBlock >> 5;
  const lastGroup = (endBlock - 1) >> 5;
  const groupEnd = (endBlock + 31) >> 5;
  let passedCount = 0;

  for (let group = firstGroup; group < groupEnd; group++) {
    // 1. blocks in scope whose names or folders can match every term
    let live = -1;
    if (group === firstGroup) {
      live &= -1 << (firstBlock & 31);
    }
    if (group === lastGroup && endBlock & 31) {
      live &= (1 << (endBlock & 31)) - 1;
    }
    if (previousBlocks) {
      live &= previousBlocks[group];
    }
    const groupBase = group * groupWords;
    let allViaDirs = -1;
    for (let i = 0; i < termCount && live; i++) {
      const term = terms[i];
      const row = i * rowWords + group;
      let nameMatch = term.canMatchName ? andColumns(signatures, groupBase, term.gramColumns) : 0;
      if (nameMatch && headBlocks && term.head) {
        nameMatch &= headBlocks[row];
      }
      nameBits[i] = nameMatch;
      live &= nameMatch | anyDirMatch[row];
      allViaDirs &= allDirMatch[row];
    }
    if (!live) {
      continue;
    }

    // 2. per ranked term: blocks where a name may start with it, start with its stem, or have a
    //    word start with it
    for (let i = 0; i < termCount; i++) {
      const term = terms[i];
      if (!term.rank || !nameBits[i]) {
        continue;
      }
      // and the exact (start, first char) bigram, which is just the first char's class
      let firstCharBits = -1;
      if (term.startColumns.length) {
        firstCharBits = signatures[groupBase + CHAR_CLASS[term.tail.charCodeAt(0) & 255]];
      }
      startBits[i] =
        firstCharBits && andColumns(signatures, groupBase, term.startColumns) & firstCharBits;
      deepStartBits[i] =
        firstCharBits &&
        andColumns(signatures, groupBase + START_HALF, term.startColumns) & firstCharBits;
      const anyStart = startBits[i] | deepStartBits[i];
      stemBits[i] = anyStart && andColumns(signatures, groupBase, term.stemColumns);
      wordBits[i] = wordStartBits(term, signatures, groupBase);
    }

    // 3. each live block: its name mask and the bound on its best key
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
        if (nameHit) {
          nameMask |= 1 << i;
        }
        if (!term.rank) {
          continue;
        }
        // name tier bound: from the start/stem tables, else word start or inside a word
        if (!nameHit) {
          tierBound += TIER_FOLDER;
          deepTierBound += TIER_FOLDER;
          continue;
        }
        let otherTier = TIER_INSIDE;
        if (term.head) {
          otherTier = TIER_FOLDER;
        } else if (wordBits[i] & blockBit) {
          otherTier = TIER_WORD;
        }
        const startTier = stemBits[i] & blockBit ? TIER_WHOLE : TIER_START;
        tierBound += startBits[i] & blockBit ? startTier : otherTier;
        deepTierBound += deepStartBits[i] & blockBit ? startTier : otherTier;
      }
      const matchesViaFolders = allViaDirs & blockBit && !nameMask;
      nameMasks[block] = nameMask | (matchesViaFolders ? ALL_VIA_FOLDERS : 0);
      let bound = Math.min(tierBound, MAX_TIER) * 8192 + blockMin[block];
      const deepMin = blockDeepMin[block];
      // the deeper names' bound counts only if there are any
      if (deepMin !== NO_DEEPER_NAMES) {
        bound = Math.min(bound, Math.min(deepTierBound, MAX_TIER) * 8192 + deepMin);
      }
      // + 1 bit: no ranked term can match a name here, so every hit has match position 63
      const noRankedName = nameMask & rankMask ? 0 : 1;
      passedBounds[passedCount] = bound * 2 + noRankedName;
      passedBlocks[passedCount] = block;
      passedCount += 1;
    }
  }
  return passedCount;
}

/** blocks of the group where a name may have a word that starts with the term (all of them
 *  when the term has no word columns or is a head term) */
function wordStartBits(term: Term, signatures: U32Array, groupBase: number): number {
  const wordColumns = term.wordColumns;
  if (!wordColumns || term.head) {
    return -1;
  }
  let bits = 0;
  for (let k = 0; k < wordColumns.length; k++) {
    bits |= signatures[groupBase + wordColumns[k]];
  }
  return bits;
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
  for (let i = 0; i < count; i++) {
    counts[(bounds[i] & 2047) + 1]++;
  }
  for (let i = 1; i < 2049; i++) {
    counts[i] += counts[i - 1];
  }
  for (let i = 0; i < count; i++) {
    const key = bounds[i] & 2047;
    const slot = counts[key];
    counts[key] = slot + 1;
    tempBlocks[slot] = blocks[i];
    tempBounds[slot] = bounds[i];
  }

  counts.fill(0);
  for (let i = 0; i < count; i++) {
    counts[(tempBounds[i] >>> 11) + 1]++;
  }
  for (let i = 1; i < 2049; i++) {
    counts[i] += counts[i - 1];
  }
  for (let i = 0; i < count; i++) {
    const key = tempBounds[i] >>> 11;
    const slot = counts[key];
    counts[key] = slot + 1;
    sortedBlocks[slot] = tempBlocks[i];
    sortedBounds[slot] = tempBounds[i];
  }

  return [sortedBlocks, sortedBounds];
}
