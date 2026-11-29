// Directory side of a query: the scope, which dirs contain each term, and inheriting those
// matches down the tree into per-term candidate blocks.
import { dirPath } from "./query-hits.ts";
import { dirPass, orBit, ownBlocks } from "./scan-dirs.ts";
import type { Index } from "./search-index.ts";
import { bnd } from "./text.ts";
import type { Term, U8, U32 } from "./types.ts";

/** the dirs [lo, hi) and files [f0, f1) a query covers; inScope marks the dirs when the input
 *  isn't sorted */
export interface Scope {
  lo: number;
  hi: number;
  f0: number;
  f1: number;
  inScope: Uint8Array | null;
}

/** per segment and term: which terms a segment contains (bits), how well (tier) and where (pos);
 *  DC: per term, the blocks with own files of the dirs ending with a "/" term's head */
export interface SegmentMatches {
  segBits: U32;
  segTier: U8;
  segPos: U8;
  DC: U32 | null;
}

export function scopeOf(ix: Index, scopeDir: number): Scope {
  const nd = ix.nd;
  const sorted = ix.sorted;
  // scope: dirs (sd, subEnd) and, when sorted, files [dirFirst, dirEnd)
  const sd = scopeDir;
  // (unsorted input: subtrees aren't contiguous, so fall back to a per-dir prefix test)
  const lo = sorted && sd ? sd + 1 : 1;
  const hi = sorted && sd ? ix.subEnd[sd] : nd;
  let f0 = 0;
  let f1 = ix.n;
  let inScope: Uint8Array | null = null;
  if (sd) {
    if (sorted) {
      f0 = ix.dirFirst[sd];
      f1 = ix.dirEnd[sd] || f0;
    } else {
      const ds = ix.dirStr;
      const dirOff = ix.dirOff;
      inScope = new Uint8Array(nd);
      const pre = dirPath(ix, sd, false);
      for (let d = 0; d < nd; d++) inScope[d] = +(d !== sd && ds.startsWith(pre, dirOff[d]));
    }
  }
  return { lo, hi, f0, f1, inScope };
}

/** Marks in ix.own the dirs whose own name contains each term, and in ix.dc the dirs ending
 *  with the head of a "/" term with a tail. */
export function termDirs(ix: Index, t: Term[], sc: Scope, NW: number): SegmentMatches {
  const { lo, hi, inScope } = sc;
  const T = t.length;
  const bs = ix.p.bs;
  const dc = ix.dc;
  const ns = ix.ns;
  const segOff = ix.segOff;
  const sgs = ix.segStr;
  const segBits = new Uint32Array(ns);
  const segTier = new Uint8Array(ns * T);
  const segPos = new Uint8Array(ns * T);
  // "/" terms with a tail: names can only match directly in a dir ending with the head
  // (blocks between that dir's first and last own file)
  let DC: U32 | null = null;
  const own = ix.own;
  own.fill(0);
  const s0 = ix.segDir0;
  const sl = ix.segDirs;
  for (let i = 0; i < T; i++) {
    const bit = 1 << i;
    const s = t[i].s;
    if (!t[i].head) {
      let g = 0;
      for (let x = sgs.indexOf(s); x >= 0; x = sgs.indexOf(s, segOff[g + 1])) {
        while (segOff[g + 1] <= x) g++;
        segBits[g] |= bit;
        const pos = x - segOff[g];
        segPos[g * T + i] = Math.min(pos, 62);
        segTier[g * T + i] =
          pos === 0
            ? s.length === segOff[g + 1] - 1 - segOff[g]
              ? 0
              : 1
            : bnd(sgs.charCodeAt(x - 1))
              ? 2
              : 3;
        for (let k = s0[g]; k < s0[g + 1]; k++) {
          const d = sl[k];
          if (d >= lo && d < hi && (!inScope || inScope[d])) own[d] |= bit;
        }
      }
      continue;
    }
    const parts = t[i].head.split("/");
    parts.pop();
    // E: dir path ends with the head (its first part may be the end of a longer segment)
    let E: Uint8Array | null = null;
    let EL: U32 | null = null;
    for (let k = 0; k < parts.length; k++)
      [E, EL] = dirsOf(ix, segMatch(ix, parts[k], k ? 1 : 0), E, lo, hi, inScope);
    if (!E || !EL) continue;
    const tail = t[i].tail;
    if (!tail) {
      orBit(own, EL, bit);
      continue;
    }
    if (ix.sorted && !DC) DC = new Uint32Array(NW * T);
    orBit(dc, EL, bit);
    if (DC) ownBlocks(DC, i * NW, EL, ix.dirOwn0, ix.dirOwn1, bs);
    orBit(own, dirsOf(ix, segMatch(ix, tail, 2), E, lo, hi, inScope)[1], bit);
  }
  return { segBits, segTier, segPos, DC };
}

/** Inherits ix.own down the tree into ix.dm and fills D (and, sorted, F); returns the folder
 *  hits (see dirPass() in ./scan-dirs.ts). */
export function inheritDirs(
  ix: Index,
  T: number,
  sc: Scope,
  NW: number,
  D: U32,
  F: U32,
  hitRank: number,
  all: number,
): U32 {
  const { lo, hi, inScope } = sc;
  const own = ix.own;
  const dm = ix.dm;
  const bs = ix.p.bs;
  if (ix.sorted)
    return dirPass(
      own,
      dm,
      ix.subEnd,
      ix.dirFirst,
      ix.dirEnd,
      lo,
      hi,
      T,
      bs,
      NW,
      D,
      F,
      hitRank,
      all,
    );
  // unsorted input: dirs aren't in preorder ranges, so walk them all (parents come first)
  const dirPar = ix.dirPar;
  const hd: number[] = [];
  for (let d = lo; d < hi; d++) {
    if (inScope && !inScope[d]) continue;
    dm[d] = own[d] | dm[dirPar[d]];
    if (own[d] & hitRank && (dm[d] & all) === all) hd.push(d);
  }
  const hitDirs = Uint32Array.from(hd);
  const fd = ix.fileDir;
  const n = ix.n;
  for (let f = 0; f < n; f++) {
    const m = dm[fd[f]];
    if (m)
      for (let i = 0; i < T; i++)
        if (m & (1 << i)) D[i * NW + (f >> (bs + 5))] |= 1 << ((f >> bs) & 31);
  }
  return hitDirs;
}

/** segments matching a piece of a "/" term: 0 suffix ("…ins/"), 1 exact, 2 prefix ("/ba…") */
function segMatch(ix: Index, p: string, how: 0 | 1 | 2): number[] | null {
  if (!p) return how === 1 ? [] : null;
  const segOff = ix.segOff;
  const sgs = ix.segStr;
  const r: number[] = [];
  const pat = how === 0 ? `${p}\n` : how === 1 ? `\n${p}\n` : `\n${p}`;
  const sh = how === 0 ? 0 : 1;
  let g = 0;
  for (let x = sgs.indexOf(pat); x >= 0; x = sgs.indexOf(pat, x + 1)) {
    const at = x + sh;
    while (segOff[g + 1] <= at) g++;
    r.push(g);
  }
  return r;
}

/** dirs in [lo, hi) whose segment is in segs (null = any) and, if given, whose parent is
 *  marked in prev; returned as a mark array plus the list of marked dirs */
function dirsOf(
  ix: Index,
  segs: number[] | null,
  prev: Uint8Array | null,
  lo: number,
  hi: number,
  inScope: Uint8Array | null,
): [Uint8Array, U32] {
  const r = new Uint8Array(ix.nd);
  const par = ix.dirPar;
  let l: U32;
  let c = 0;
  if (!segs) {
    l = new Uint32Array(Math.max(0, hi - lo));
    for (let d = lo; d < hi; d++)
      if ((!prev || prev[par[d]]) && (!inScope || inScope[d])) {
        r[d] = 1;
        l[c++] = d;
      }
    return [r, l.subarray(0, c)];
  }
  const s0 = ix.segDir0;
  const sl = ix.segDirs;
  let m = 0;
  for (const g of segs) m += s0[g + 1] - s0[g];
  l = new Uint32Array(m);
  for (const g of segs)
    for (let k = s0[g]; k < s0[g + 1]; k++) {
      const d = sl[k];
      if (d >= lo && d < hi && !r[d] && (!prev || prev[par[d]]) && (!inScope || inScope[d])) {
        r[d] = 1;
        l[c++] = d;
      }
    }
  return [r, l.subarray(0, c)];
}
