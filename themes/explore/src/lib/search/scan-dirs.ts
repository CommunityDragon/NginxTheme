// Hot loops of a query over the dir tree: inheriting term matches down it, folder ranking keys,
// and dir lists to bitsets. prepare() in ./query.ts strings them together.
// They are small standalone functions on typed arrays: V8 optimizes (and, when a new query
// shape deopts one, re-optimizes) each of them quickly and independently.

import type { Top } from "./top.ts";
import type { U8, U32 } from "./types.ts";

/** one preorder pass over the dirs whose own name matches a term (own[d] != 0): every match
 *  is inherited by the whole subtree (a contiguous dir range) and, for the first matching
 *  ancestor, by its contiguous file range -> per term, blocks with a file under a matching
 *  dir (D) / with only such files (F). Returns the dirs that match all terms with their own
 *  name (folder hits). */
export function dirPass(
  own: U32,
  dm: U32,
  subEnd: U32,
  dirFirst: U32,
  dirEnd: U32,
  lo: number,
  hi: number,
  T: number,
  bs: number,
  NW: number,
  D: U32,
  F: U32,
  hitMask: number,
  all: number,
): U32 {
  const B = 1 << bs;
  const hits = new Uint32Array(Math.max(0, hi - lo));
  let nh = 0;
  for (let d = lo; d < hi; d++) {
    const m = own[d];
    if (!m) continue;
    const nw = m & ~dm[d];
    if (nw) {
      for (let x = d, e = subEnd[d]; x < e; x++) dm[x] |= nw;
      const fa = dirFirst[d];
      const fe = dirEnd[d];
      if (fe > fa)
        for (let i = 0; i < T; i++) {
          if (!(nw & (1 << i))) continue;
          const o = i * NW;
          for (let x = fa >> bs, e = ((fe - 1) >> bs) + 1; x < e; x++)
            D[o + (x >> 5)] |= 1 << (x & 31);
          for (let x = (fa + B - 1) >> bs, e = fe >> bs; x < e; x++)
            F[o + (x >> 5)] |= 1 << (x & 31);
        }
    }
    if (m & hitMask && (dm[d] & all) === all) hits[nh++] = d;
  }
  return hits.subarray(0, nh);
}

/** folder hits of plain terms: a dir's key only depends on its segment and its depth */
export function folderKeys(
  hits: U32,
  dirSeg: U32,
  segBits: U32,
  segTier: U8,
  segPos: U8,
  segOff: U32,
  depth: U8,
  rank: number,
  T: number,
  top: Top,
): void {
  // per segment (computed on first use): tier, and length * 64 + position
  const ns = segOff.length - 1;
  const sT = new Int16Array(ns).fill(-1);
  const sL = new Uint16Array(ns);
  for (let h = 0; h < hits.length; h++) {
    const d = hits[h];
    const g = dirSeg[d];
    let tier = sT[g];
    if (tier < 0) {
      const m = segBits[g] & rank;
      let pos = 63;
      tier = 0;
      for (let i = 0; i < T; i++) {
        const bit = 1 << i;
        if (!(rank & bit)) continue;
        if (m & bit) {
          tier += segTier[g * T + i];
          if (pos === 63) pos = segPos[g * T + i];
        } else tier += 4;
      }
      sT[g] = tier;
      sL[g] = Math.min(segOff[g + 1] - 1 - segOff[g], 255) * 64 + pos;
    }
    top.put((((tier * 32 + Math.min(depth[d], 31)) * 16384 + sL[g]) * 2 + 1) * 4194304 + d);
  }
}

/** m[d] |= bit for each d in l */
export function orBit(m: U8 | U32, l: U32, bit: number) {
  for (let k = 0; k < l.length; k++) m[l[k]] |= bit;
}

/** marks, in the bitset row at o, the blocks holding each listed dir's own files */
export function ownBlocks(DC: U32, o: number, l: U32, own0: U32, own1: U32, bs: number) {
  for (let k = 0; k < l.length; k++) {
    const fa = own0[l[k]];
    const fe = own1[l[k]];
    if (fe <= fa) continue;
    for (let x = fa >> bs, xe = ((fe - 1) >> bs) + 1; x < xe; x++)
      DC[o + (x >> 5)] |= 1 << (x & 31);
  }
}
