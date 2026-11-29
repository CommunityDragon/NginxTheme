// The hot loops of a query: signature tests, directory marking, ranking keys. Plain functions
// on typed arrays (see the note below); Index.prepare() in query.ts strings them together.

import { SLEV } from "./signature.ts";
import { CLS } from "./text.ts";
import type { Term, U8, U16, U32 } from "./types.ts";

/** the K smallest keys seen so far, sorted */
export class Top {
  keys: Float64Array;
  kn = 0;
  K: number;
  constructor(K: number) {
    this.K = K;
    this.keys = new Float64Array(K + 1);
  }
  put(k: number): void {
    const keys = this.keys;
    const K = this.K;
    const kn = this.kn;
    if (kn === K && k >= keys[K - 1]) return;
    let lo = 0;
    let hi = kn;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (keys[m] < k) lo = m + 1;
      else hi = m;
    }
    keys.copyWithin(lo + 1, lo, kn);
    keys[lo] = k;
    if (kn < K) this.kn = kn + 1;
  }
  kth(): number {
    return this.kn === this.K
      ? this.keys[this.K - 1]
      : Number.POSITIVE_INFINITY;
  }
}

// The hot loops below are small standalone functions on typed arrays: V8 optimizes (and, when
// a new query shape deopts one, re-optimizes) each of them quickly and independently.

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
    top.put(
      (((tier * 32 + Math.min(depth[d], 31)) * 16384 + sL[g]) * 2 + 1) *
        4194304 +
        d,
    );
  }
}

/** does the name at [s, e) of blk end with every string in ends? */
export function endsOk(
  blk: string,
  ends: string[],
  s: number,
  e: number,
): boolean {
  for (let k = 0; k < ends.length; k++) {
    const x = ends[k];
    if (e - x.length < s || !blk.startsWith(x, e - x.length)) return false;
  }
  return true;
}

/** AND of the signature columns `g` for 32-block group at `o` (all ones if g is empty) */
export function cols(sig: U32, o: number, g: number[]): number {
  let m = -1;
  for (let k = 0; k < g.length && m; k++) m &= sig[o + g[k]];
  return m;
}

/** signature test of blocks [b0, b1), 32 at a time: fills candidates (ob) with a lower bound
 *  on their best key (ok20) and returns their count */
export function sigPass(
  t: Term[],
  sig: U32,
  W: number,
  b0: number,
  b1: number,
  L2: U32 | null,
  D: U32,
  F: U32,
  DC: U32 | null,
  NW: number,
  bmin: U16,
  bmin2: U16,
  nmk: U32,
  ob: U32,
  ok20: U32,
): number {
  const T = t.length;
  const rankMask = t.reduce((m, x, i) => (x.rank ? m | (1 << i) : m), 0);
  const nm = new Int32Array(T);
  const st = new Int32Array(T);
  const st1 = new Int32Array(T);
  const sm = new Int32Array(T);
  const wd = new Int32Array(T);
  let nc = 0;
  for (let w = b0 >> 5, we = (b1 + 31) >> 5; w < we; w++) {
    let c = -1;
    if (w === b0 >> 5) c &= -1 << (b0 & 31);
    if (w === (b1 - 1) >> 5 && b1 & 31) c &= (1 << (b1 & 31)) - 1;
    if (L2) c &= L2[w];
    const o = w * W;
    let full = -1;
    for (let i = 0; i < T && c; i++) {
      const ti = t[i];
      let m = ti.nm ? cols(sig, o, ti.g) : 0;
      if (m && DC && ti.head) m &= DC[i * NW + w];
      nm[i] = m;
      c &= m | D[i * NW + w];
      full &= F[i * NW + w];
    }
    if (!c) continue;
    for (let i = 0; i < T; i++) {
      const ti = t[i];
      if (!ti.rank || !nm[i]) continue;
      // and the exact (start, first char) bigram, which is just the first char's class
      const e0 = ti.st.length ? sig[o + CLS[ti.tail.charCodeAt(0) & 255]] : -1;
      st[i] = e0 && cols(sig, o, ti.st) & e0;
      st1[i] = e0 && cols(sig, o + SLEV, ti.st) & e0;
      sm[i] = st[i] | st1[i] && cols(sig, o, ti.sm);
      let x = 0;
      const g = ti.wd;
      if (!g || ti.head) x = -1;
      else for (let k = 0; k < g.length; k++) x |= sig[o + g[k]];
      wd[i] = x;
    }
    while (c) {
      const j = 31 - Math.clz32(c & -c);
      c &= c - 1;
      const bm = 1 << j;
      const b = (w << 5) | j;
      let nameMask = 0;
      let lb = 0;
      let lb1 = 0;
      for (let i = 0; i < T; i++) {
        const ti = t[i];
        const s = nm[i] & bm;
        if (s) nameMask |= 1 << i;
        if (!ti.rank) continue;
        // name tier bound: from the start/stem tables, else word start or inside a word
        if (!s) {
          lb += 4;
          lb1 += 4;
          continue;
        }
        const x = ti.head ? 4 : wd[i] & bm ? 2 : 3;
        const y = sm[i] & bm ? 0 : 1;
        lb += st[i] & bm ? y : x;
        lb1 += st1[i] & bm ? y : x;
      }
      nmk[b] = nameMask | (full & bm && !nameMask ? 0x80000000 : 0);
      // + 1 bit: no ranked term can match a name here, so every hit has match position 63
      let k = Math.min(lb, 127) * 8192 + bmin[b];
      const v2 = bmin2[b];
      if (v2 !== 0xffff) k = Math.min(k, Math.min(lb1, 127) * 8192 + v2);
      ok20[nc] = k * 2 + +!(nameMask & rankMask);
      ob[nc++] = b;
    }
  }
  return nc;
}

/** stable 2-pass radix sort of ob by the 21-bit ok20 (ties keep block order) */
export function radix(ob: U32, ok20: U32, nc: number): [U32, U32] {
  const cand = new Uint32Array(nc);
  const cv = new Uint32Array(nc);
  const tb = new Uint32Array(nc);
  const tv = new Uint32Array(nc);
  const cnt = new Uint32Array(2049);
  for (let x = 0; x < nc; x++) cnt[(ok20[x] & 2047) + 1]++;
  for (let x = 1; x < 2049; x++) cnt[x] += cnt[x - 1];
  for (let x = 0; x < nc; x++) {
    const o = cnt[ok20[x] & 2047]++;
    tb[o] = ob[x];
    tv[o] = ok20[x];
  }
  cnt.fill(0);
  for (let x = 0; x < nc; x++) cnt[(tv[x] >>> 11) + 1]++;
  for (let x = 1; x < 2049; x++) cnt[x] += cnt[x - 1];
  for (let x = 0; x < nc; x++) {
    const o = cnt[tv[x] >>> 11]++;
    cand[o] = tb[x];
    cv[o] = tv[x];
  }
  return [cand, cv];
}

/** m[d] |= bit for each d in l */
export function orBit(m: U8 | U32, l: U32, bit: number) {
  for (let k = 0; k < l.length; k++) m[l[k]] |= bit;
}

/** marks, in the bitset row at o, the blocks holding each listed dir's own files */
export function ownBlocks(
  DC: U32,
  o: number,
  l: U32,
  own0: U32,
  own1: U32,
  bs: number,
) {
  for (let k = 0; k < l.length; k++) {
    const fa = own0[l[k]];
    const fe = own1[l[k]];
    if (fe <= fa) continue;
    for (let x = fa >> bs, xe = ((fe - 1) >> bs) + 1; x < xe; x++)
      DC[o + (x >> 5)] |= 1 << (x & 31);
  }
}
