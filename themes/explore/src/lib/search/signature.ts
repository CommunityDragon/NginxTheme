// Signature layout: the bit budget of one block and the hashes that place a gram in it.
// (a block's signature is built by addLine() in ./build.ts and tested by sigPass() in
// ./scan-blocks.ts, so both import this)
import type { Params } from "./types.ts";

// 64 files per block, 2048 hashed trigram bits, 128 blocks (8192 files) per piece; see README for the sweep
export const DEFAULT: Params = { bs: 6, tri: 11, ps: 7 };

export const BIG = 4096;
// per block: hashed name prefixes of 1..4 chars ("a name starts with it"), in two halves:
// names at the block's smallest depth, and deeper names (whose own smallest depth * 256 +
// length is bmin2), so a block that mixes depths still gets a tight bound
export const SBITS = 512;
export const SLEV = 256;
export const startHash = (key: number, k: number) => Math.imul(key + (k << 24), 0x9e3779b1) >>> 24;
// per block: hashed "stems" (the whole name and every prefix ending before a "."), two bits
// each, so a block's best tier can be told apart: 0 exact/stem vs 1 plain prefix
export const STBITS = 1024;
export const stemMix = (h: number) => Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
export const NONE = 255;
