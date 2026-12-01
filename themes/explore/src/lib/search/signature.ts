// Signature layout: the bit budget of one block and the hashes that place a gram in it.
// (a block's signature is built by addLine() in ./build.ts and tested by testSignatures() in
// ./scan-blocks.ts, so both import this)
//
// One block's signature is Index.signatureBits bits, in four tables (start = startTableOffset,
// stem = stemTableOffset on Index):
//   [0, BIGRAM_BITS)            exact bigrams: (previous char class << 6) | char class, where
//                               class 0 is the start of a name (see CHAR_CLASS in ./text.ts)
//   [BIGRAM_BITS, start)        hashed trigrams, 2^tri bits (none when tri is 0)
//   [start, start + START_BITS) name prefixes of 1..4 chars, by startHash()
//   [stem, stem + STEM_BITS)    stems, two bits each, by stemMix()
// where start = BIGRAM_BITS + 2^tri and stem = start + START_BITS.
import type { Params } from "./types.ts";

/** 64 files per block, 2048 hashed trigram bits, 128 blocks (8192 files) per piece; see README
 *  for the sweep. */
export const DEFAULT_PARAMS: Params = { bs: 6, tri: 11, ps: 7 };

/** Bits of the exact bigram table: 64 char classes squared. */
export const BIGRAM_BITS = 4096;
/** Bits of the name start table. Per block: hashed name prefixes of 1..4 chars ("a name starts
 *  with it"), in two halves: names at the block's smallest depth, and deeper names (whose own
 *  smallest depth * 256 + length is blockDeepMin), so a block that mixes depths still gets a tight
 *  bound. */
export const START_BITS = 512;
/** Bits in each half of the start table. */
export const START_HALF = 256;

/**
 * Slot (0..255) of a name prefix in one half of the start table. `prefixKey` packs the prefix's
 * char classes, 6 bits each (last char in the low bits); `lastIndex` (0..3) is its length - 1.
 * 0x9e3779b1 is the 32-bit golden ratio (Fibonacci hashing: the top 8 bits are well mixed).
 */
export const startHash = (prefixKey: number, lastIndex: number) =>
  Math.imul(prefixKey + (lastIndex << 24), 0x9e3779b1) >>> 24;

/** Bits of the stem table. Per block: hashed "stems" (the whole name and every prefix ending
 *  before a "."), two bits each, so a block's best tier can be told apart: 0 exact/stem vs 1
 *  plain prefix. */
export const STEM_BITS = 1024;
/** Spread an FNV-1a hash of a stem; its low 10 bits and the next 10 are the two stem bits. */
export const stemMix = (hash: number) => Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
/** Tier of a name that matches no ranked term (tiers are 0..4, see prepare() in ./query.ts). */
export const NO_TIER = 255;

/** name tiers, best first, summed over the ranked terms into a key's tier: the whole name (or
 *  its stem), the name's start, a word start, inside a word, and only through a folder */
export const TIER_WHOLE = 0;
export const TIER_START = 1;
export const TIER_WORD = 2;
export const TIER_INSIDE = 3;
export const TIER_FOLDER = 4;
