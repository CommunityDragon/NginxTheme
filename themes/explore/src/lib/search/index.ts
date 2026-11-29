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
import { restore, save } from "./persist.ts";
import { search } from "./query.ts";
import {
  BIG,
  DEFAULT,
  SBITS,
  SLEV,
  STBITS,
  startHash,
  stemMix,
} from "./signature.ts";
import { CLS, dec, encode, grow8, grow32 } from "./text.ts";
import type { Params, Result, Saved, Snap, U16, U32 } from "./types.ts";

export { DEFAULT } from "./signature.ts";
export type { Hit, Params, Result, Saved, Snap } from "./types.ts";

export class Index {
  p: Params;
  W: number;
  S0: number;
  T0: number;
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
  nameB: Uint8Array | null = null;
  nameBO: Uint8Array | null = null;
  cold = 0;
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
  pb = new Uint8Array(1 << 18);
  pbO = new Uint8Array(1 << 18);
  pbLen = 0;
  pbUp = false;
  gOff = 0; // global name byte offset at start of current piece
  dirB = new Uint8Array(1 << 16);
  dirBO = new Uint8Array(1 << 16);
  dirLen = 0;
  dirUp = false;
  hash = new Map<number, number>();
  chain = new Int32Array(1 << 12);
  segMap = new Map<string, number>();
  segParts: string[] = [];
  cur = 0;
  carry: Uint8Array | null = null;
  tailN = -1;
  tailS = "";
  tailO: string | null = null;
  dirN = -1;
  // start-table bits of the current block's files, written once its smallest depth is known
  pn = 0;
  pendH = new Uint8Array(4 << 6);
  pendC = new Uint8Array(1 << 6);
  pendV = new Uint16Array(1 << 6);
  pendDirty = false;
  subEnd: U32 = new Uint32Array(0);
  // query scratch
  dm: U32 = new Uint32Array(0);
  dc: U32 = new Uint32Array(0);
  own: U32 = new Uint32Array(0); // per dir: terms its own segment matches
  segDir0: U32 = new Uint32Array(1); // dirs grouped by segment (CSR start per segment)
  segDirs: U32 = new Uint32Array(0);
  last: {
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

  line(buf: Uint8Array, s: number, e: number): void {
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
  flushStart(final = true): void {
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

  flushPiece(): void {
    this.pieces.push(dec(this.pb.subarray(0, this.pbLen)));
    this.piecesO.push(this.pbUp ? dec(this.pbO.subarray(0, this.pbLen)) : null);
    this.gOff += this.pbLen;
    this.pbLen = 0;
    this.pbUp = false;
  }

  eqDir(d: number, buf: Uint8Array, s: number, e: number): boolean {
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
  dir(buf: Uint8Array, s: number, e: number): number {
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
  syncDirs(): void {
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
  piece(k: number): [string, string | null, number] {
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

  // ---------------------------------------------------------------- persistence (./persist.ts)
  /** persistable form: a few scalars plus one list of typed arrays (the worker stores them as one Blob) */
  save(): Saved {
    return save(this);
  }

  u32s(): U32[] {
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

  /** inverse of save(). File names are decoded lazily per piece (or ahead of time by warm()),
   *  so this takes a few ms. */
  static load(meta: Saved["meta"], buf: ArrayBuffer): Index {
    return restore(new Index(meta.p), meta, buf);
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

  passD = "";
  passOk = true;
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

  // ---------------------------------------------------------------- query (./query.ts)
  /** run a query; a generator so the worker can slice it and drop it when stale.
   *  During the scan it yields functions that snapshot the current top hits. */
  search(
    q: string,
    scopeDir = 0,
    limit = 50,
  ): Generator<Snap | undefined, Result, void> {
    return search(this, q, scopeDir, limit);
  }
}
