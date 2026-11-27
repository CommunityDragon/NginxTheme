// File-path search index. No DOM, no deps: runs in the worker and in node benches.
//
// Layout (all typed arrays / a few big strings, never one string per path):
//   pieces[k]   lowercase file names of files [k*PF, (k+1)*PF), each followed by "\n",
//               decoded with x-user-defined so string index == byte offset
//   nameOff     Uint32 byte offset of each name in the global name space (n+1 entries)
//   fileDir     Uint32 dir id of each file (input order, which is sorted by full path)
//   dirStr      every dir path ("a/b/") followed by "\n"; dir 0 is the root ""
//   dirOff/dirPar/dirDepth/dirFirst/dirEnd   per dir; dirs are created in preorder, so a
//               dir's subtree is a contiguous dir-id range and a contiguous file range
//   sig         per block of B files: exact bigram bitmap (4096 bits) + hashed trigram
//               bitmap (2^tri bits); a block is only scanned if it may contain the term.
//               Stored bit-sliced: word (g * W + bit) holds that bit for blocks 32g..32g+31,
//               so testing a term against every block reads a few contiguous columns.

export interface Params {
  bs: number;
  tri: number;
  ps: number;
}
// 64 files per block, 2048 hashed trigram bits, 128 blocks (8192 files) per piece; see README for the sweep
export const DEFAULT: Params = { bs: 6, tri: 11, ps: 7 };

export interface Hit {
  p: string;
  n: number;
  d: 0 | 1;
  h: number[];
}
/** total/dirs count every match; done: the index was complete when the query ran;
 *  partial: scan not finished yet; settled: items are final, total is still being counted */
export interface Result {
  items: Hit[];
  total: number;
  dirs: number;
  done: boolean;
  partial?: boolean;
  settled?: boolean;
}
/** snapshot of a running search; now: worth showing immediately (top-K just became final) */
export interface Snap {
  (): Result;
  now?: boolean;
}

const BIG = 4096;
// per block: hashed name prefixes of 1..4 chars ("a name starts with it"), in two halves:
// names at the block's smallest depth, and deeper names (whose own smallest depth * 256 +
// length is bmin2), so a block that mixes depths still gets a tight bound
const SBITS = 512;
const SLEV = 256;
const startHash = (key: number, k: number) =>
  Math.imul(key + (k << 24), 0x9e3779b1) >>> 24;
// per block: hashed "stems" (the whole name and every prefix ending before a "."), two bits
// each, so a block's best tier can be told apart: 0 exact/stem vs 1 plain prefix
const STBITS = 1024;
const stemMix = (h: number) => Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
const NONE = 255;
const DEC = new TextDecoder("x-user-defined");
const UTF = new TextDecoder();
const HIGH = /[^\0-\x7f]/;
/** bytes -> string with string index == byte offset. x-user-defined is ~20x slower than the
 *  UTF-8 ASCII fast path in Chrome, so use it only when a byte >= 0x80 is present. */
const dec = (b: Uint8Array): string => {
  const s = UTF.decode(b);
  return s.length === b.length && !HIGH.test(s) ? s : DEC.decode(b);
};
const ENC = new TextEncoder();
/** inverse of dec() */
const encInto = (s: string, out: Uint8Array, at: number) => {
  if (!HIGH.test(s)) ENC.encodeInto(s, out.subarray(at, at + s.length));
  else for (let i = 0; i < s.length; i++) out[at + i] = s.charCodeAt(i) & 255;
};
const CLS = new Uint8Array(256);
for (let b = 0; b < 256; b++)
  CLS[b] =
    b > 96 && b < 123
      ? b - 96
      : b > 47 && b < 58
        ? b - 21
        : b === 95
          ? 37
          : b === 45
            ? 38
            : b === 46
              ? 39
              : b === 32
                ? 40
                : 41 + (b % 23);

type U32 = Uint32Array<ArrayBuffer>;
type U8 = Uint8Array<ArrayBuffer>;
type U16 = Uint16Array<ArrayBuffer>;
const bnd = (c: number) => c === 95 || c === 45 || c === 46 || c === 32;
const grow32 = (a: U32, need: number): U32 => {
  if (need <= a.length) return a;
  const r = new Uint32Array(Math.max(need, a.length * 2));
  r.set(a);
  return r;
};
const grow8 = (a: U8, need: number): U8 => {
  if (need <= a.length) return a;
  const r = new Uint8Array(Math.max(need, a.length * 2));
  r.set(a);
  return r;
};

/** query text -> lowercase string in the same char space as the index */
export const encode = (s: string): string => {
  const b = new TextEncoder().encode(s);
  let r = "";
  for (const c of b)
    r += String.fromCharCode(
      c > 127 ? 0xf700 + c : c > 64 && c < 91 ? c | 32 : c,
    );
  return r;
};
/** index-space string (x-user-defined) -> real unicode string */
const decodeOut = (s: string): string => {
  if (!/[-]/.test(s)) return s;
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255;
  return new TextDecoder().decode(b);
};

interface Term {
  s: string; // full term text
  head: string; // slash terms: text up to and including the last "/"
  tail: string; // slash terms: text after the last "/"
  rank: boolean; // counts towards ranking (glob parts don't)
  g: number[]; // signature bits that must all be set
  st: number[]; // bits for "a name starts with it" (start-of-name grams)
  sm: number[]; // bits for "a name is it, or starts with it plus a dot"
  wd: number[] | null; // bits for "it starts a word" (separator + first char), any one; null = always
  nm: boolean; // can match inside a file name at all
}
export interface Saved {
  meta: {
    p: Params;
    n: number;
    nd: number;
    ns: number;
    sorted: boolean;
    lens: number[];
  };
  parts: (Uint8Array | Uint16Array | Uint32Array)[];
}
interface Glob {
  parts: string[];
  a0: boolean;
  a1: boolean;
}

/** the K smallest keys seen so far, sorted */
class Top {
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
function dirPass(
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
function folderKeys(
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
function endsOk(blk: string, ends: string[], s: number, e: number): boolean {
  for (let k = 0; k < ends.length; k++) {
    const x = ends[k];
    if (e - x.length < s || !blk.startsWith(x, e - x.length)) return false;
  }
  return true;
}

/** AND of the signature columns `g` for 32-block group at `o` (all ones if g is empty) */
function cols(sig: U32, o: number, g: number[]): number {
  let m = -1;
  for (let k = 0; k < g.length && m; k++) m &= sig[o + g[k]];
  return m;
}

/** signature test of blocks [b0, b1), 32 at a time: fills candidates (ob) with a lower bound
 *  on their best key (ok20) and returns their count */
function sigPass(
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
function radix(ob: U32, ok20: U32, nc: number): [U32, U32] {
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

/** name offsets from byte lengths (255: the next entry of `big`) */
function unLens(lens: U8, big: U32): U32 {
  const n = lens.length;
  const no = new Uint32Array(n + 1);
  let s = 0;
  let b = 0;
  for (let f = 0; f < n; f++) {
    no[f] = s;
    const l = lens[f];
    s += l === 255 ? big[b++] : l;
  }
  no[n] = s;
  return no;
}

/** fileDir from (first file, dir) runs */
function unRuns(runs: U32, n: number): U32 {
  const fd = new Uint32Array(n);
  for (let r = 0; r < runs.length; r += 2) {
    const e = r + 2 < runs.length ? runs[r + 2] : n;
    const d = runs[r + 1];
    for (let f = runs[r]; f < e; f++) fd[f] = d;
  }
  return fd;
}

/** m[d] |= bit for each d in l */
function orBit(m: U8 | U32, l: U32, bit: number) {
  for (let k = 0; k < l.length; k++) m[l[k]] |= bit;
}

/** marks, in the bitset row at o, the blocks holding each listed dir's own files */
function ownBlocks(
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

export class Index {
  p: Params;
  W: number;
  private S0: number;
  private T0: number;
  B: number;
  PF: number;
  n = 0;
  nameOff: U32 = new Uint32Array(1 << 16);
  fileDir: U32 = new Uint32Array(1 << 16);
  sig: U32 = new Uint32Array(0);
  /** per block: smallest depth * 256 + name length of its files (bounds the rank key) */
  bmin: U16 = new Uint16Array(1 << 10);
  /** per block: the same over its files deeper than its smallest depth (0xffff = none); not
   *  persisted, rebuilt on load */
  bmin2: U16 = new Uint16Array(1 << 10);
  /** tests: never stop early (results must be identical either way) */
  exhaustive = false;
  pieces: string[] = [];
  // after load(): raw name bytes, decoded into pieces on first use
  private nameB: Uint8Array | null = null;
  private nameBO: Uint8Array | null = null;
  private cold = 0;
  piecesO: (string | null)[] = [];
  sorted = true;
  done = false;
  nd = 0;
  dirOff: U32 = new Uint32Array(1 << 12);
  dirPar: U32 = new Uint32Array(1 << 12);
  dirFirst: U32 = new Uint32Array(1 << 12);
  dirEnd: U32 = new Uint32Array(1 << 12); // exclusive end of the subtree's file range
  // range from the first to past the last file directly in the dir (end 0 = none); not
  // persisted, rebuilt from fileDir on load
  dirOwn0: U32 = new Uint32Array(1 << 12);
  dirOwn1: U32 = new Uint32Array(1 << 12);
  dirDepth = new Uint8Array(1 << 12);
  dirStr = "";
  dirStrO: string | null = null;
  dirSeg: U32 = new Uint32Array(1 << 12); // last path segment of each dir, as a segment id
  segStr = "\n"; // unique segments, "\n"-separated; seg 0 is the root's empty name
  segOff: U32 = new Uint32Array(1 << 12);
  ns = 1;
  // build-only state
  private pb = new Uint8Array(1 << 18);
  private pbO = new Uint8Array(1 << 18);
  private pbLen = 0;
  private pbUp = false;
  private gOff = 0; // global name byte offset at start of current piece
  private dirB = new Uint8Array(1 << 16);
  private dirBO = new Uint8Array(1 << 16);
  private dirLen = 0;
  private dirUp = false;
  private hash = new Map<number, number>();
  private chain = new Int32Array(1 << 12);
  private segMap = new Map<string, number>();
  private segParts: string[] = [];
  private cur = 0;
  private carry: Uint8Array | null = null;
  private tailN = -1;
  private tailS = "";
  private tailO: string | null = null;
  private dirN = -1;
  // start-table bits of the current block's files, written once its smallest depth is known
  private pn = 0;
  private pendH = new Uint8Array(4 << 6);
  private pendC = new Uint8Array(1 << 6);
  private pendV = new Uint16Array(1 << 6);
  private pendDirty = false;
  private subEnd: U32 = new Uint32Array(0);
  // query scratch
  private dm: U32 = new Uint32Array(0);
  private dc: U32 = new Uint32Array(0);
  private own: U32 = new Uint32Array(0); // per dir: terms its own segment matches
  private segDir0: U32 = new Uint32Array(1); // dirs grouped by segment (CSR start per segment)
  private segDirs: U32 = new Uint32Array(0);
  private last: {
    key: string;
    scope: number;
    n: number;
    blocks: U32;
    res: Result;
  } | null = null;

  constructor(p: Params = DEFAULT) {
    this.p = p;
    this.B = 1 << p.bs;
    this.S0 = BIG + (p.tri ? 1 << p.tri : 0);
    this.T0 = this.S0 + SBITS;
    this.W = this.T0 + STBITS; // bits per block = words per 32-block group
    this.PF = 1 << (p.bs + p.ps);
    this.nd = 1; // root dir ""
    this.dirB[0] = 10;
    this.dirBO[0] = 10;
    this.dirLen = 1;
    this.dirOff[1] = 1;
    this.chain[0] = -1;
    this.hash.set(0x811c9dc5, 0);
    this.segOff[1] = 1;
    this.segMap.set("", 0);
  }

  // ---------------------------------------------------------------- build
  /** feed raw bytes of files.exported.txt; may split lines anywhere */
  push(chunk: Uint8Array): void {
    const buf = chunk;
    let s = 0;
    if (this.carry) {
      const nl = chunk.indexOf(10);
      if (nl < 0) {
        const c = new Uint8Array(this.carry.length + chunk.length);
        c.set(this.carry);
        c.set(chunk, this.carry.length);
        this.carry = c;
        return;
      }
      const c = new Uint8Array(this.carry.length + nl);
      c.set(this.carry);
      c.set(chunk.subarray(0, nl), this.carry.length);
      this.carry = null;
      this.line(c, 0, c.length);
      s = nl + 1;
    }
    for (;;) {
      const nl = buf.indexOf(10, s);
      if (nl < 0) break;
      this.line(buf, s, nl);
      s = nl + 1;
    }
    if (s < buf.length) this.carry = buf.slice(s);
  }

  finish(): void {
    if (this.carry) this.line(this.carry, 0, this.carry.length);
    this.carry = null;
    if (this.pbLen) this.flushPiece();
    this.flushStart();
    this.nameOff = this.nameOff.slice(0, this.n + 1);
    this.fileDir = this.fileDir.slice(0, this.n);
    this.sig = this.sig.slice(0, ((this.blocks() + 31) >> 5) * this.W);
    this.bmin = this.bmin.slice(0, this.blocks());
    this.bmin2 = this.bmin2.slice(0, this.blocks());
    const nd = this.nd;
    this.dirOff = this.dirOff.slice(0, nd + 1);
    this.dirPar = this.dirPar.slice(0, nd);
    this.dirFirst = this.dirFirst.slice(0, nd);
    this.dirEnd = this.dirEnd.slice(0, nd);
    this.dirOwn0 = this.dirOwn0.slice(0, nd);
    this.dirOwn1 = this.dirOwn1.slice(0, nd);
    this.dirDepth = this.dirDepth.slice(0, nd);
    this.dirSeg = this.dirSeg.slice(0, nd);
    this.segOff = this.segOff.slice(0, this.ns + 1);
    this.syncDirs();
    this.hash.clear();
    this.segMap.clear();
    this.dirB = this.dirBO = this.pb = this.pbO = new Uint8Array(0);
    this.chain = new Int32Array(0);
    this.done = true;
  }

  blocks(): number {
    return (this.n + this.B - 1) >> this.p.bs;
  }

  private line(buf: Uint8Array, s: number, e: number): void {
    if (e > s && buf[e - 1] === 13) e--;
    let sl = e - 1;
    while (sl >= s && buf[sl] !== 47) sl--;
    const de = sl + 1;
    if (de === e) return; // empty name / directory entry
    let d = this.cur;
    if (
      de - s !== this.dirOff[d + 1] - 1 - this.dirOff[d] ||
      !this.eqDir(d, buf, s, de)
    )
      d = this.cur = this.dir(buf, s, de);
    const f = this.n;
    // subtree contiguity (== input sorted by path): every ancestor's last file must be f-1
    for (let a = d; ; a = this.dirPar[a]) {
      const end = this.dirEnd[a];
      if (end !== f && end !== 0) this.sorted = false;
      if (end === 0) this.dirFirst[a] = f;
      this.dirEnd[a] = f + 1;
      if (a === 0) break;
    }
    if (!this.dirOwn1[d]) this.dirOwn0[d] = f;
    this.dirOwn1[d] = f + 1;
    const len = e - de;
    if (this.pb.length < this.pbLen + len + 1) {
      this.pb = grow8(this.pb, this.pbLen + len + 1);
      this.pbO = grow8(this.pbO, this.pb.length);
    }
    const bi = f >> this.p.bs;
    const W = this.W;
    if (this.sig.length < ((bi >> 5) + 1) * W)
      this.sig = grow32(this.sig, ((bi >> 5) + 1) * W);
    if (this.bmin.length <= bi) {
      const r = new Uint16Array(this.bmin.length * 2);
      r.set(this.bmin);
      this.bmin = r;
      const r2 = new Uint16Array(r.length);
      r2.set(this.bmin2);
      this.bmin2 = r2;
    }
    const bv = Math.min(this.dirDepth[d], 31) * 256 + Math.min(len, 255);
    if (!(f & (this.B - 1)) || bv < this.bmin[bi]) this.bmin[bi] = bv;
    const sig = this.sig;
    const base = (bi >> 5) * W;
    const bm = 1 << (bi & 31);
    const tri = this.p.tri;
    const tsh = 32 - tri;
    const pb = this.pb;
    const pbO = this.pbO;
    let o = this.pbLen;
    // class 0 is "start of name": (0, first char) is an exact bigram; prefixes of 1..4 chars
    // also go to the small hashed start table, where sorted neighbours share most of them
    const T0 = base + this.T0;
    const ph = this.pn * 4;
    let pk = 0;
    let sh = 0x811c9dc5;
    let p1 = 0;
    let p2 = 0;
    for (let i = de; i < e; i++) {
      let b = buf[i];
      pbO[o] = b;
      if (b > 64 && b < 91) {
        b |= 32;
        this.pbUp = true;
      }
      if (b === 46 && i > de) {
        const m = stemMix(sh);
        sig[T0 + (m & 1023)] |= bm;
        sig[T0 + ((m >>> 10) & 1023)] |= bm;
      }
      sh = Math.imul(sh ^ b, 16777619);
      pb[o++] = b;
      const c = CLS[b];
      const g = (p1 << 6) | c;
      sig[base + g] |= bm;
      const k = i - de;
      if (k < 4) {
        pk = (pk << 6) | c;
        this.pendH[ph + k] = startHash(pk, k);
      }
      if (tri && k > 1)
        sig[base + BIG + (Math.imul((p2 << 12) | g, 0x9e3779b1) >>> tsh)] |= bm;
      p2 = p1;
      p1 = c;
    }
    if (e > de) {
      const m = stemMix(sh);
      sig[T0 + (m & 1023)] |= bm;
      sig[T0 + ((m >>> 10) & 1023)] |= bm;
    }
    pb[o] = pbO[o] = 10;
    this.pbLen = o + 1;
    if (this.nameOff.length < f + 2) {
      this.nameOff = grow32(this.nameOff, f + 2);
      this.fileDir = grow32(this.fileDir, f + 2);
    }
    this.nameOff[f + 1] = this.gOff + this.pbLen;
    this.fileDir[f] = d;
    this.pendC[this.pn] = Math.min(len, 4);
    this.pendV[this.pn++] = bv;
    this.n = f + 1;
    if (!(this.n & (this.B - 1))) this.flushStart();
    if ((this.n & (this.PF - 1)) === 0) this.flushPiece();
  }

  /** write the pending start-table bits of the current block: names at its smallest depth in
   *  the first half, deeper ones in the second; final: the block is complete */
  private flushStart(final = true): void {
    const pn = this.pn;
    if (!pn) return;
    const bi = (this.n - 1) >> this.p.bs;
    const o = (bi >> 5) * this.W + this.S0;
    const bm = 1 << (bi & 31);
    const sig = this.sig;
    if (this.pendDirty) for (let x = 0; x < SBITS; x++) sig[o + x] &= ~bm;
    this.pendDirty = !final;
    const d0 = this.bmin[bi] >> 8;
    let m2 = final ? 0xffff : this.bmin[bi];
    for (let j = 0; j < pn; j++) {
      const v = this.pendV[j];
      const deep = v >> 8 > d0;
      if (deep && v < m2) m2 = v;
      for (let k = 0; k < this.pendC[j]; k++) {
        const h = this.pendH[j * 4 + k];
        if (!final || !deep) sig[o + h] |= bm;
        if (!final || deep) sig[o + SLEV + h] |= bm;
      }
    }
    this.bmin2[bi] = m2;
    if (final) this.pn = 0;
  }

  private flushPiece(): void {
    this.pieces.push(dec(this.pb.subarray(0, this.pbLen)));
    this.piecesO.push(this.pbUp ? dec(this.pbO.subarray(0, this.pbLen)) : null);
    this.gOff += this.pbLen;
    this.pbLen = 0;
    this.pbUp = false;
  }

  private eqDir(d: number, buf: Uint8Array, s: number, e: number): boolean {
    const db = this.dirB;
    const o = this.dirOff[d] - s;
    for (let i = e - 1; i >= s; i--) {
      let b = buf[i];
      if (b > 64 && b < 91) b |= 32;
      if (db[o + i] !== b) return false;
    }
    return true;
  }

  /** find or create dir buf[s,e) (ends with "/"), creating ancestors first */
  private dir(buf: Uint8Array, s: number, e: number): number {
    let h = 0x811c9dc5;
    for (let i = s; i < e; i++) {
      let b = buf[i];
      if (b > 64 && b < 91) b |= 32;
      h = Math.imul(h ^ b, 16777619);
    }
    for (let d = this.hash.get(h) ?? -1; d >= 0; d = this.chain[d])
      if (
        this.dirOff[d + 1] - 1 - this.dirOff[d] === e - s &&
        this.eqDir(d, buf, s, e)
      )
        return d;
    let ps = e - 2;
    while (ps >= s && buf[ps] !== 47) ps--;
    const par = ps < s ? 0 : this.dir(buf, s, ps + 1);
    const d = this.nd++;
    const cap = d + 2;
    if (this.dirOff.length < cap) {
      this.dirOff = grow32(this.dirOff, cap);
      this.dirPar = grow32(this.dirPar, cap);
      this.dirFirst = grow32(this.dirFirst, cap);
      this.dirEnd = grow32(this.dirEnd, cap);
      this.dirOwn0 = grow32(this.dirOwn0, cap);
      this.dirOwn1 = grow32(this.dirOwn1, cap);
      this.dirSeg = grow32(this.dirSeg, cap);
      const dd = new Uint8Array(this.dirOff.length);
      dd.set(this.dirDepth);
      this.dirDepth = dd;
      const ch = new Int32Array(this.dirOff.length);
      ch.set(this.chain);
      this.chain = ch;
    }
    const len = e - s;
    this.dirB = grow8(this.dirB, this.dirLen + len + 1);
    this.dirBO = grow8(this.dirBO, this.dirB.length);
    let o = this.dirLen;
    for (let i = s; i < e; i++) {
      let b = buf[i];
      this.dirBO[o] = b;
      if (b > 64 && b < 91) {
        b |= 32;
        this.dirUp = true;
      }
      this.dirB[o++] = b;
    }
    this.dirB[o] = this.dirBO[o] = 10;
    this.dirLen = o + 1;
    this.dirOff[d + 1] = this.dirLen;
    this.dirPar[d] = par;
    this.dirDepth[d] = this.dirDepth[par] + 1;
    const seg = dec(this.dirB.subarray(this.dirOff[d] + ps + 1 - s, o - 1));
    let g = this.segMap.get(seg);
    if (g === undefined) {
      g = this.ns++;
      this.segMap.set(seg, g);
      this.segParts.push(seg);
      this.segOff = grow32(this.segOff, g + 2);
      this.segOff[g + 1] = this.segOff[g] + seg.length + 1;
    }
    this.dirSeg[d] = g;
    this.chain[d] = this.hash.get(h) ?? -1;
    this.hash.set(h, d);
    return d;
  }

  /** dirStr + subtree ends, refreshed lazily while streaming */
  private syncDirs(): void {
    if (this.dirN === this.nd) return;
    const nd = this.nd;
    if (!this.done) {
      this.dirStr = dec(this.dirB.subarray(0, this.dirLen));
      this.dirStrO = this.dirUp
        ? dec(this.dirBO.subarray(0, this.dirLen))
        : null;
      if (this.segParts.length) this.segStr += `${this.segParts.join("\n")}\n`;
      this.segParts = [];
    }
    const se = new Uint32Array(nd);
    for (let d = 0; d < nd; d++) se[d] = d + 1;
    for (let d = nd - 1; d > 0; d--)
      if (se[d] > se[this.dirPar[d]]) se[this.dirPar[d]] = se[d];
    this.subEnd = se;
    this.dm = new Uint32Array(nd);
    this.dc = new Uint32Array(nd);
    this.own = new Uint32Array(nd);
    // dirs by segment, so a query touches only the dirs whose names match
    const ns = this.ns;
    const ds = this.dirSeg;
    const s0 = new Uint32Array(ns + 1);
    for (let d = 0; d < nd; d++) s0[ds[d] + 1]++;
    for (let g = 0; g < ns; g++) s0[g + 1] += s0[g];
    const at = s0.slice(0, ns);
    const sl = new Uint32Array(nd);
    for (let d = 0; d < nd; d++) sl[at[ds[d]]++] = d;
    this.segDir0 = s0;
    this.segDirs = sl;
    this.dirN = nd;
  }

  /** string holding file f's name, and the global offset where that string starts */
  private piece(k: number): [string, string | null, number] {
    if (k < this.pieces.length) {
      const b = this.nameOff[k * this.PF];
      if (this.pieces[k] === undefined && this.nameB) {
        const e = this.nameOff[Math.min(this.n, (k + 1) * this.PF)];
        this.pieces[k] = dec(this.nameB.subarray(b, e));
        if (this.nameBO) this.piecesO[k] = dec(this.nameBO.subarray(b, e));
        if (!--this.cold) this.nameB = this.nameBO = null; // let the loaded buffer go
      }
      return [this.pieces[k], this.piecesO[k], b];
    }
    if (this.tailN !== this.n) {
      this.tailS = dec(this.pb.subarray(0, this.pbLen));
      this.tailO = this.pbUp ? dec(this.pbO.subarray(0, this.pbLen)) : null;
      this.tailN = this.n;
    }
    return [this.tailS, this.tailO, this.gOff];
  }

  // ---------------------------------------------------------------- persistence
  /** persistable form: a few scalars plus one list of typed arrays (the worker stores them as one Blob) */
  save(): Saved {
    if (!this.done) throw new Error("not finished");
    const total = this.nameOff[this.n];
    const names = new Uint8Array(total);
    const hasO = this.piecesO.some((x) => x);
    const namesO = hasO ? new Uint8Array(total) : null;
    for (let k = 0; k < this.pieces.length; k++) {
      const [p, po, b] = this.piece(k);
      encInto(p, names, b);
      if (namesO) encInto(po ?? p, namesO, b);
    }
    const bin = (x: string) => {
      const u = new Uint8Array(x.length);
      encInto(x, u, 0);
      return u;
    };
    // nameOff and fileDir are stored compactly (they are 4 bytes per file in memory):
    // name lengths as bytes (255 = look in `big`), and fileDir as (first file, dir) runs
    const n = this.n;
    const no = this.nameOff;
    const fd = this.fileDir;
    const lens = new Uint8Array(n);
    const big: number[] = [];
    const runs: number[] = [];
    for (let f = 0; f < n; f++) {
      const l = no[f + 1] - no[f];
      if (l < 255) lens[f] = l;
      else {
        lens[f] = 255;
        big.push(l);
      }
      if (!f || fd[f] !== fd[f - 1]) runs.push(f, fd[f]);
    }
    const parts: Saved["parts"] = [
      Uint32Array.from(runs),
      Uint32Array.from(big),
      ...this.u32s().slice(2),
      this.bmin,
      this.dirDepth,
      lens,
      names,
      bin(this.dirStr),
      bin(this.segStr),
    ];
    if (namesO) parts.push(namesO);
    if (this.dirStrO) parts.push(bin(this.dirStrO));
    return {
      meta: {
        p: this.p,
        n: this.n,
        nd: this.nd,
        ns: this.ns,
        sorted: this.sorted,
        lens: parts.map((a) => a.length),
      },
      parts,
    };
  }

  private u32s(): U32[] {
    return [
      this.nameOff,
      this.fileDir,
      this.sig,
      this.dirOff,
      this.dirSeg,
      this.segOff,
      this.dirPar,
      this.dirFirst,
      this.dirEnd,
    ];
  }

  /** inverse of save(); `buf` is the concatenation of save().parts. File names are decoded
   *  lazily per piece (or ahead of time by warm()), so this takes a few ms. */
  static load(meta: Saved["meta"], buf: ArrayBuffer): Index {
    const x = new Index(meta.p);
    let at = 0;
    let i = 0;
    const L = meta.lens;
    const u32 = () => {
      const a = new Uint32Array(buf, at, L[i]).slice();
      at += L[i++] * 4;
      return a;
    };
    const u8 = () => {
      const a = new Uint8Array(buf, at, L[i]);
      at += L[i++];
      return a;
    };
    x.n = meta.n;
    x.nd = meta.nd;
    x.ns = meta.ns;
    x.sorted = meta.sorted;
    const runs = u32();
    const big = u32();
    [x.sig, x.dirOff, x.dirSeg, x.segOff, x.dirPar, x.dirFirst, x.dirEnd] = x
      .u32s()
      .slice(2)
      .map(u32);
    x.bmin = new Uint16Array(buf, at, L[i]).slice();
    at += L[i++] * 2;
    x.dirDepth = u8().slice();
    x.nameOff = unLens(u8(), big);
    x.fileDir = unRuns(runs, x.n);
    x.nameB = u8();
    x.dirStr = dec(u8());
    x.segStr = dec(u8());
    if (i < L.length) x.nameBO = u8();
    if (i < L.length) x.dirStrO = dec(u8());
    const np = Math.ceil(x.n / x.PF);
    x.pieces = new Array(np);
    x.piecesO = new Array(np).fill(null);
    x.cold = np;
    x.done = true;
    x.hash.clear();
    x.dirB = x.dirBO = x.pb = x.pbO = new Uint8Array(0);
    const o0 = new Uint32Array(x.nd);
    const o1 = new Uint32Array(x.nd);
    const fd = x.fileDir;
    for (let f = 0; f < x.n; f++) {
      const d = fd[f];
      if (!o1[d]) o0[d] = f;
      o1[d] = f + 1;
    }
    x.dirOwn0 = o0;
    x.dirOwn1 = o1;
    // bmin2: smallest depth * 256 + length among each block's files below its smallest depth
    const b2 = new Uint16Array(x.bmin.length).fill(0xffff);
    const no = x.nameOff;
    const dd = x.dirDepth;
    for (let f = 0; f < x.n; f++) {
      const b = f >> x.p.bs;
      const v =
        Math.min(dd[fd[f]], 31) * 256 + Math.min(no[f + 1] - no[f] - 1, 255);
      if (v >> 8 > x.bmin[b] >> 8 && v < b2[b]) b2[b] = v;
    }
    x.bmin2 = b2;
    x.syncDirs();
    return x;
  }

  /** decode not-yet-decoded name pieces for up to `ms`; true when none are left */
  warm(ms: number): boolean {
    const end = performance.now() + ms;
    for (let k = 0; k < this.pieces.length && this.cold; k++) {
      if (this.pieces[k] === undefined) this.piece(k);
      if (performance.now() > end) break;
    }
    return !this.cold;
  }

  /** approximate bytes held */
  bytes(): number {
    let s =
      this.dirStr.length +
      (this.dirStrO?.length ?? 0) +
      (this.nameB?.length ?? 0) +
      (this.nameBO?.length ?? 0);
    for (const p of this.pieces) s += p?.length ?? 0;
    for (const p of this.piecesO) s += p?.length ?? 0;
    s += this.segStr.length;
    for (const a of [
      ...this.u32s(),
      this.dirOwn0,
      this.dirOwn1,
      this.bmin,
      this.bmin2,
      this.dirDepth,
      this.dm,
      this.dc,
      this.subEnd,
    ])
      s += a.byteLength;
    return s + this.pb.length * 2 + this.dirB.length * 2;
  }

  /** dir id of a folder path like "game/assets/" ("" = root), or -1 */
  findDir(path: string): number {
    this.syncDirs();
    if (!path) return 0;
    const i = this.dirStr.indexOf(`\n${encode(path)}\n`);
    if (i < 0) return -1;
    // dirs are "\n"-separated, so the match start is the end of the previous dir
    let lo = 0;
    let hi = this.nd;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (this.dirOff[m] <= i + 1) lo = m + 1;
      else hi = m;
    }
    return lo - 1;
  }

  private passD = "";
  private passOk = true;
  /** true when a folder findDir() can't find yet never will: the list is complete, or it is
   *  sorted by path and the newest file already sorts past everything under `path` */
  passed(path: string): boolean {
    if (this.done) return true;
    if (!this.sorted || !this.n) return false;
    this.syncDirs();
    const c = this.cur;
    const d = this.dirStr.slice(this.dirOff[c], this.dirOff[c + 1] - 1);
    // in a sorted list the newest file's dir only steps back to one of its own parents
    if (d < this.passD && !this.passD.startsWith(d)) this.passOk = false;
    this.passD = d;
    const p = encode(path);
    return this.passOk && d > p && !d.startsWith(p);
  }

  // ---------------------------------------------------------------- query
  private terms(q: string): { t: Term[]; globs: Glob[] } {
    const t: Term[] = [];
    const globs: Glob[] = [];
    const add = (s: string, rank: boolean) => {
      if (t.length >= 16 || t.some((x) => x.s === s && x.rank === rank)) return;
      const ls = s.lastIndexOf("/");
      const head = ls < 0 ? "" : s.slice(0, ls + 1);
      const tail = ls < 0 ? s : s.slice(ls + 1);
      t.push({
        s,
        head,
        tail,
        rank,
        g: head && !tail ? [] : this.grams(tail),
        st: tail ? this.startGrams(tail) : [],
        sm: tail ? this.stemBits(tail) : [],
        wd: this.wordGrams(s),
        nm: !head || !!tail,
      });
    };
    for (const w of encode(q.trim()).split(/\s+/)) {
      if (!w) continue;
      if (w.includes("*")) {
        const parts = w.split("*").filter(Boolean);
        if (!parts.length) continue;
        globs.push({ parts, a0: w[0] !== "*", a1: w[w.length - 1] !== "*" });
        for (const p of parts) add(p, false);
      } else add(w, true);
    }
    return { t, globs };
  }

  private stemBits(s: string): number[] {
    let h = 0x811c9dc5;
    for (let k = 0; k < s.length; k++)
      h = Math.imul(h ^ (s.charCodeAt(k) & 255), 16777619);
    const m = stemMix(h);
    return [this.T0 + (m & 1023), this.T0 + ((m >>> 10) & 1023)];
  }

  private startGrams(s: string): number[] {
    let pk = 0;
    const g: number[] = [];
    for (let k = 0; k < Math.min(s.length, 4); k++) {
      pk = (pk << 6) | CLS[s.charCodeAt(k) & 255];
      g.push(this.S0 + startHash(pk, k));
    }
    return g;
  }

  private wordGrams(s: string): number[] | null {
    if (bnd(s.charCodeAt(0))) return null;
    const c0 = CLS[s.charCodeAt(0) & 255];
    const g: number[] = [];
    for (const sep of [37, 38, 39, 40]) g.push((sep << 6) | c0);
    return g;
  }

  private grams(s: string): number[] {
    const g: number[] = [];
    const seen = new Set<number>();
    const put = (bit: number) => {
      if (seen.has(bit)) return;
      seen.add(bit);
      g.push(bit);
    };
    const tri = this.p.tri;
    for (let i = 1; i < s.length; i++) {
      const c1 = CLS[s.charCodeAt(i - 1) & 255];
      const c = CLS[s.charCodeAt(i) & 255];
      const b = (c1 << 6) | c;
      put(b);
      if (tri && i > 1)
        put(
          BIG +
            (Math.imul(
              (CLS[s.charCodeAt(i - 2) & 255] << 12) | b,
              0x9e3779b1,
            ) >>>
              (32 - tri)),
        );
    }
    return g;
  }

  /** run a query; a generator so the worker can slice it and drop it when stale.
   *  During the scan it yields functions that snapshot the current top hits. */
  *search(
    q: string,
    scopeDir = 0,
    limit = 50,
  ): Generator<Snap | undefined, Result, void> {
    // the loops live in prepare()'s closures: V8 optimizes those, not a generator's own body
    const r = this.prepare(q, scopeDir, limit);
    if ("items" in r) return r;
    const { nc, scan, bound, kth, snap, end } = r;
    let t0 = performance.now();
    let j = 0;
    for (; j < nc; j++) {
      if (!this.exhaustive && bound(j) >= kth()) break;
      scan(j, true);
      if ((j & 31) === 31 && performance.now() - t0 > 4) {
        yield snap(false);
        t0 = performance.now();
      }
    }
    if (j < nc) {
      // top-K is final; count the remaining matches
      yield snap(true);
      t0 = performance.now();
      for (; j < nc; j++) {
        scan(j, false);
        if ((j & 63) === 63 && performance.now() - t0 > 4) {
          yield snap(true);
          t0 = performance.now();
        }
      }
    }
    return end();
  }

  /** segments matching a piece of a "/" term: 0 suffix ("…ins/"), 1 exact, 2 prefix ("/ba…") */
  private segMatch(p: string, how: 0 | 1 | 2): number[] | null {
    if (!p) return how === 1 ? [] : null;
    const segOff = this.segOff;
    const sgs = this.segStr;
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
  private dirsOf(
    segs: number[] | null,
    prev: Uint8Array | null,
    lo: number,
    hi: number,
    inScope: Uint8Array | null,
  ): [Uint8Array, U32] {
    const r = new Uint8Array(this.nd);
    const par = this.dirPar;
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
    const s0 = this.segDir0;
    const sl = this.segDirs;
    let m = 0;
    for (const g of segs) m += s0[g + 1] - s0[g];
    l = new Uint32Array(m);
    for (const g of segs)
      for (let k = s0[g]; k < s0[g + 1]; k++) {
        const d = sl[k];
        if (
          d >= lo &&
          d < hi &&
          !r[d] &&
          (!prev || prev[par[d]]) &&
          (!inScope || inScope[d])
        ) {
          r[d] = 1;
          l[c++] = d;
        }
      }
    return [r, l.subarray(0, c)];
  }

  private prepare(
    q: string,
    scopeDir: number,
    limit: number,
  ):
    | Result
    | {
        nc: number;
        scan: (j: number, score: boolean) => void;
        bound: (j: number) => number;
        kth: () => number;
        snap: (settled: boolean) => Snap;
        end: () => Result;
      } {
    this.syncDirs();
    if (!this.done) this.flushStart(false); // the incomplete last block: bits in both halves
    const { t, globs } = this.terms(q);
    const T = t.length;
    if (!T) return { items: [], total: 0, dirs: 0, done: this.done };
    const nd = this.nd;
    const n = this.n;
    const B = this.B;
    const bs = this.p.bs;
    const key = `${t.map((x) => `${x.rank ? "" : "*"}${x.s}`).join(" ")}|${globs.map((g) => `${g.a0}${g.parts}${g.a1}`)}`;
    const L = this.last;
    if (
      L &&
      L.key === key &&
      L.scope === scopeDir &&
      L.n === n &&
      // a result from before the list finished says done:false; the same files are now final
      L.res.done === this.done &&
      L.res.items.length >= Math.min(limit, L.res.total)
    )
      return L.res;
    const ds = this.dirStr;
    const dirOff = this.dirOff;
    const dirPar = this.dirPar;
    const dirSeg = this.dirSeg;
    const sorted = this.sorted;
    const dm = this.dm;
    const dc = this.dc;
    dm.fill(0);
    dc.fill(0);
    // scope: dirs (sd, subEnd) and, when sorted, files [dirFirst, dirEnd)
    const sd = scopeDir;
    // (unsorted input: subtrees aren't contiguous, so fall back to a per-dir prefix test)
    const lo = sorted && sd ? sd + 1 : 1;
    const hi = sorted && sd ? this.subEnd[sd] : nd;
    let f0 = 0;
    let f1 = n;
    let inScope: Uint8Array | null = null;
    if (sd) {
      if (sorted) {
        f0 = this.dirFirst[sd];
        f1 = this.dirEnd[sd] || f0;
      } else {
        inScope = new Uint8Array(nd);
        const pre = this.dirPath(sd, false);
        for (let d = 0; d < nd; d++)
          inScope[d] = +(d !== sd && ds.startsWith(pre, dirOff[d]));
      }
    }
    const all = (1 << T) - 1 || -1;
    // 1. which dirs contain each term (relative to the scope).
    // Terms without "/" are matched against the ~7k unique path segments, then inherited
    // down the tree. Terms with "/" are split into segments and chained up the parents:
    // "ins/x/ba" = a dir whose segment ends in "ins", a child named "x", a child starting "ba".
    const ns = this.ns;
    const segOff = this.segOff;
    const sgs = this.segStr;
    const segBits = new Uint32Array(ns);
    const segTier = new Uint8Array(ns * T);
    const segPos = new Uint8Array(ns * T);
    const nb = this.blocks();
    const b0 = f0 >> bs;
    const b1 = f1 ? ((f1 - 1) >> bs) + 1 : 0;
    const NW = (nb + 31) >> 5;
    const D = new Uint32Array(NW * T);
    const F = new Uint32Array(NW * T);
    // "/" terms with a tail: names can only match directly in a dir ending with the head
    // (blocks between that dir's first and last own file)
    let DC: U32 | null = null;
    const own = this.own;
    own.fill(0);
    const s0 = this.segDir0;
    const sl = this.segDirs;
    for (let i = 0; i < T; i++) {
      const bit = 1 << i;
      const s = t[i].s;
      if (!t[i].head) {
        let g = 0;
        for (
          let x = sgs.indexOf(s);
          x >= 0;
          x = sgs.indexOf(s, segOff[g + 1])
        ) {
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
        [E, EL] = this.dirsOf(
          this.segMatch(parts[k], k ? 1 : 0),
          E,
          lo,
          hi,
          inScope,
        );
      if (!E || !EL) continue;
      const tail = t[i].tail;
      if (!tail) {
        orBit(own, EL, bit);
        continue;
      }
      if (sorted && !DC) DC = new Uint32Array(NW * T);
      orBit(dc, EL, bit);
      if (DC) ownBlocks(DC, i * NW, EL, this.dirOwn0, this.dirOwn1, bs);
      orBit(
        own,
        this.dirsOf(this.segMatch(tail, 2), E, lo, hi, inScope)[1],
        bit,
      );
    }

    // Ranking key (lower is better), packed into one float:
    //   tier (sum over ranked terms: 0 exact/stem, 1 name prefix, 2 word start, 3 inside a word,
    //   4 only in a folder), then depth, name length, match position, folder-before-file, id.
    // Tier, depth and length come first so a block's best possible key can be bounded from its
    // signature and its smallest (depth, length): blocks are visited best-bound first and the
    // top-K is final as soon as the next bound can't beat the K-th key. Counting the rest of
    // the matches continues afterwards (cheaper, and cancellable).
    const top = new Top(limit);
    const SH = 4194304; // 2^22 ids; bit 22 = folder; the rest is the rank
    const rankAll = t.reduce((m, x, i) => (x.rank ? m | (1 << i) : m), 0);
    // terms that make a folder a hit with its own name: plain terms, and "/" terms whose
    // tail (or, without a tail, last head part) names it
    const hitRank = t.reduce(
      (m, x, i) =>
        x.rank && (!x.head || x.tail || x.head.length > 1) ? m | (1 << i) : m,
      0,
    );

    // 2. inherit matches down the tree; per term, candidate blocks from folders:
    //    D = a file's dir contains term i, F = every file's dir does
    let hitDirs: U32;
    if (sorted)
      hitDirs = dirPass(
        own,
        dm,
        this.subEnd,
        this.dirFirst,
        this.dirEnd,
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
    else {
      // unsorted input: dirs aren't in preorder ranges, so walk them all (parents come first)
      const hd: number[] = [];
      for (let d = lo; d < hi; d++) {
        if (inScope && !inScope[d]) continue;
        dm[d] = own[d] | dm[dirPar[d]];
        if (own[d] & hitRank && (dm[d] & all) === all) hd.push(d);
      }
      hitDirs = Uint32Array.from(hd);
      const fd = this.fileDir;
      for (let f = 0; f < n; f++) {
        const m = dm[fd[f]];
        if (m)
          for (let i = 0; i < T; i++)
            if (m & (1 << i))
              D[i * NW + (f >> (bs + 5))] |= 1 << ((f >> bs) & 31);
      }
    }

    // 3. folders whose own name matches
    let dirs = 0;
    if (!globs.length && !t.some((x) => x.head && x.rank)) {
      folderKeys(
        hitDirs,
        dirSeg,
        segBits,
        segTier,
        segPos,
        segOff,
        this.dirDepth,
        rankAll,
        T,
        top,
      );
      dirs = hitDirs.length;
    } else if (!globs.length)
      for (const d of hitDirs) {
        const g = dirSeg[d];
        const m = segBits[g] & rankAll;
        let tier = 0;
        let pos = 63;
        for (let i = 0; i < T; i++) {
          const ti = t[i];
          if (!ti.rank) continue;
          if (m & (1 << i)) {
            tier += segTier[g * T + i];
            if (pos === 63) pos = segPos[g * T + i];
          } else if (ti.head && own[d] & hitRank & (1 << i)) {
            // the dir's own name is the tail (prefix match) or ends the head (suffix match)
            const sl = segOff[g + 1] - 1 - segOff[g];
            const x =
              ti.tail ||
              ti.head.slice(
                ti.head.lastIndexOf("/", ti.head.length - 2) + 1,
                -1,
              );
            const at = ti.tail ? 0 : sl - x.length;
            tier +=
              x.length === sl
                ? 0
                : ti.tail
                  ? 1
                  : bnd(sgs.charCodeAt(segOff[g] + at - 1))
                    ? 2
                    : 3;
            if (pos === 63) pos = Math.min(at, 62);
          } else tier += 4;
        }
        dirs++;
        const len = Math.min(segOff[g + 1] - 1 - segOff[g], 255);
        top.put(
          ((((tier * 32 + Math.min(this.dirDepth[d], 31)) * 256 + len) * 64 +
            pos) *
            2 +
            1) *
            SH +
            d,
        );
      }

    const L2 =
      L &&
      L.scope === scopeDir &&
      L.n === n &&
      L.key.split("|")[1] === "" &&
      !globs.length &&
      !L.key.includes("*") &&
      L.key
        .split("|")[0]
        .split(" ")
        .every((o) => t.some((x) => x.s.includes(o)))
        ? L.blocks
        : null;
    const hitBlocks = new Uint32Array(NW);

    // 4. signature test of every block in scope -> candidates with a lower bound on their key
    const ob = new Uint32Array(Math.max(0, b1 - b0));
    const ok20 = new Uint32Array(ob.length);
    const nmk = new Uint32Array(nb ? b1 : 0); // per block: terms whose name signature passed (+ bit 31: all files match via folders)
    const nc = sigPass(
      t,
      this.sig,
      this.W,
      b0,
      b1,
      L2,
      D,
      F,
      DC,
      NW,
      this.bmin,
      this.bmin2,
      nmk,
      ob,
      ok20,
    );
    const [cand, cv] = radix(ob, ok20, nc);

    // 5. scan candidates best-bound first
    const nameOff = this.nameOff;
    const fileDir = this.fileDir;
    const depth = this.dirDepth;
    const nt = new Uint8Array(B * T);
    const np = new Uint8Array(B);
    const PF = this.PF;
    // end-anchored glob parts without "/" ("*.ogg"): the name itself must end with them
    const gEnd = globs
      .filter((g) => g.a1 && !g.parts[g.parts.length - 1].includes("/"))
      .map((g) => g.parts[g.parts.length - 1]);
    let total = 0;
    let pk = -1;
    let pc = "";
    let pBase = 0;
    const scan = (j: number, score: boolean) => {
      const b = cand[j];
      const w = b >> 5;
      const bm = 1 << (b & 31);
      const nameMask = nmk[b] & 0x7fffffff;
      let fa = b << bs;
      let fe = fa + B;
      if (fa < f0) fa = f0;
      if (fe > f1) fe = f1;
      const bulk = nmk[b] >>> 31 && !globs.length && !inScope;
      if (bulk) {
        // every file matches only through its folders
        total += fe - fa;
        hitBlocks[w] |= bm;
        if (!score) return;
      }
      // per-file name tiers for terms whose signature passed
      nt.fill(NONE, 0, (fe - fa) * T);
      np.fill(63);
      const k0 = (fa / PF) | 0;
      if (k0 !== pk) {
        pk = k0;
        [pc, , pBase] = this.piece(k0);
      }
      let blk = "";
      let bo = 0;
      if (nameMask || gEnd.length) {
        bo = nameOff[fa] - pBase;
        blk = pc.slice(bo, nameOff[fe] - pBase);
      }
      for (let i = 0; i < T; i++) {
        if (!(nameMask & (1 << i))) continue;
        const ti = t[i];
        if (ti.head) {
          if (!ti.tail) continue;
          for (let f = fa; f < fe; f++) {
            if (!(dc[fileDir[f]] & (1 << i))) continue;
            const s = nameOff[f] - pBase - bo;
            if (blk.startsWith(ti.tail, s)) {
              const nl = nameOff[f + 1] - nameOff[f] - 1;
              nt[(f - fa) * T + i] =
                ti.tail.length === nl || blk[s + ti.tail.length] === "."
                  ? 0
                  : 1;
              if (ti.rank && np[f - fa] === 63) np[f - fa] = 0;
            }
          }
          continue;
        }
        const s = ti.s;
        const sep = bnd(s.charCodeAt(0));
        let f = fa;
        for (let x = blk.indexOf(s); x >= 0; x = blk.indexOf(s, x + 1)) {
          while (nameOff[f + 1] - pBase - bo <= x) f++;
          const st = nameOff[f] - pBase - bo;
          const pos = x - st;
          const nl = nameOff[f + 1] - nameOff[f] - 1;
          const tier =
            pos === 0
              ? s.length === nl || blk.charCodeAt(x + s.length) === 46
                ? 0
                : 1
              : sep || bnd(blk.charCodeAt(x - 1))
                ? 2
                : 3;
          const o = (f - fa) * T + i;
          if (tier < nt[o]) nt[o] = tier;
          if (ti.rank && np[f - fa] === 63) np[f - fa] = Math.min(pos, 62);
          x = nameOff[f + 1] - pBase - bo - 1; // first hit per name is enough
        }
      }
      let hit = false;
      for (let f = fa; f < fe; f++) {
        const d = fileDir[f];
        if (inScope && !inScope[d]) continue;
        const m = dm[d];
        const o = (f - fa) * T;
        let tier = 0;
        let good = true;
        for (let i = 0; i < T; i++) {
          const v = nt[o + i];
          if (v !== NONE) tier += t[i].rank ? v : 0;
          else if (m & (1 << i)) tier += t[i].rank ? 4 : 0;
          else {
            good = false;
            break;
          }
        }
        if (!good) continue;
        if (
          gEnd.length &&
          !endsOk(
            blk,
            gEnd,
            nameOff[f] - pBase - bo,
            nameOff[f + 1] - pBase - bo - 1,
          )
        )
          continue;
        if (globs.length && !this.globOk(globs, f, d)) continue;
        hit = true;
        if (!bulk) total++;
        if (!score) continue;
        const nl = Math.min(nameOff[f + 1] - nameOff[f] - 1, 255);
        top.put(
          (((tier * 32 + Math.min(depth[d], 31)) * 256 + nl) * 64 +
            np[f - fa]) *
            2 *
            SH +
            f,
        );
      }
      if (hit) hitBlocks[w] |= bm;
    };
    const snap = (settled: boolean): Snap => {
      const fn: Snap = () => ({
        items: this.hits(top.keys, top.kn, t),
        total: total + dirs,
        dirs,
        done: this.done,
        partial: true,
        settled,
      });
      fn.now = settled;
      return fn;
    };
    return {
      nc,
      scan,
      // lower bound on any key in candidate j: its (tier, depth, length), position 0 or 63,
      // and its first file id (ties on everything else go to the lower id)
      bound: (j) =>
        ((cv[j] >>> 1) * 64 + (cv[j] & 1) * 63) * 2 * SH + cand[j] * B,
      kth: () => top.kth(),
      snap,
      end: () => {
        const res: Result = {
          items: this.hits(top.keys, top.kn, t),
          total: total + dirs,
          dirs,
          done: this.done,
        };
        this.last = { key, scope: scopeDir, n, blocks: hitBlocks, res };
        return res;
      },
    };
  }

  private hits(keys: Float64Array, kn: number, t: Term[]): Hit[] {
    const SH = 4194304;
    const items: Hit[] = [];
    for (let k = 0; k < kn; k++) {
      const v = keys[k];
      const id = v % SH;
      items.push(
        Math.floor(v / SH) % 2 ? this.dirHit(id, t) : this.fileHit(id, t),
      );
    }
    return items;
  }

  private globOk(gl: Glob[], f: number, d: number): boolean {
    const path = this.dirPath(d, false) + this.name(f, false);
    for (const g of gl) {
      let at = 0;
      for (let k = 0; k < g.parts.length; k++) {
        const pt = g.parts[k];
        let x = path.indexOf(pt, at);
        if (k === 0 && g.a0)
          while (x > 0 && path[x - 1] !== "/") x = path.indexOf(pt, x + 1);
        if (k === g.parts.length - 1 && g.a1) {
          const y = path.length - pt.length;
          x =
            y >= at &&
            path.startsWith(pt, y) &&
            (k || !g.a0 || y === 0 || path[y - 1] === "/")
              ? y
              : -1;
        }
        if (x < 0) return false;
        at = x + pt.length;
      }
    }
    return true;
  }

  private dirPath(d: number, orig: boolean): string {
    const s = orig && this.dirStrO ? this.dirStrO : this.dirStr;
    return s.slice(this.dirOff[d], this.dirOff[d + 1] - 1);
  }

  private name(f: number, orig: boolean): string {
    const [p, po, base] = this.piece((f / this.PF) | 0);
    return (orig && po ? po : p).slice(
      this.nameOff[f] - base,
      this.nameOff[f + 1] - base - 1,
    );
  }

  private hl(low: string, from: number, t: Term[]): number[] {
    const r: number[] = [];
    for (const x of t) {
      let i = low.indexOf(x.s, from);
      if (i < 0) i = low.lastIndexOf(x.s);
      if (i >= 0) r.push(i, i + x.s.length);
    }
    return r;
  }

  private fileHit(f: number, t: Term[]): Hit {
    const d = this.fileDir[f];
    const dp = this.dirPath(d, false);
    const low = dp + this.name(f, false);
    return {
      p: decodeOut(this.dirPath(d, true) + this.name(f, true)),
      n: dp.length,
      d: 0,
      h: this.hl(low, dp.length, t),
    };
  }

  private dirHit(d: number, t: Term[]): Hit {
    const low = this.dirPath(d, false);
    const ns = low.lastIndexOf("/", low.length - 2) + 1;
    return {
      p: decodeOut(this.dirPath(d, true)),
      n: ns,
      d: 1,
      h: this.hl(low, ns, t),
    };
  }
}
