// Hot loops of a query over blocks: signature tests, and sorting the candidates by the bound on
// their best key. prepare() in ./query.ts strings them together.
// They are small standalone functions on typed arrays: V8 optimizes (and, when a new query
// shape deopts one, re-optimizes) each of them quickly and independently.

import { SLEV } from "./signature.ts";
import { CLS } from "./text.ts";
import type { Term, U16, U32 } from "./types.ts";

/** does the name at [s, e) of blk end with every string in ends? */
export function endsOk(blk: string, ends: string[], s: number, e: number): boolean {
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
