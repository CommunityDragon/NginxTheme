// Building an index from the streamed list: one call per line appends the name to the current
// piece, the file to its dir (./dir-table.ts) and the name's grams to its block's signature.
import { addDir, sameDir, syncDirs } from "./dir-table.ts";
import type { Index } from "./search-index.ts";
import { BIG, SBITS, SLEV, startHash, stemMix } from "./signature.ts";
import { CLS, dec, grow8, grow32 } from "./text.ts";

/** feed raw bytes of files.exported.txt; may split lines anywhere */
export function pushBytes(ix: Index, chunk: Uint8Array): void {
  const buf = chunk;
  let s = 0;
  if (ix.carry) {
    const nl = chunk.indexOf(10);
    if (nl < 0) {
      const c = new Uint8Array(ix.carry.length + chunk.length);
      c.set(ix.carry);
      c.set(chunk, ix.carry.length);
      ix.carry = c;
      return;
    }
    const c = new Uint8Array(ix.carry.length + nl);
    c.set(ix.carry);
    c.set(chunk.subarray(0, nl), ix.carry.length);
    ix.carry = null;
    addLine(ix, c, 0, c.length);
    s = nl + 1;
  }
  for (;;) {
    const nl = buf.indexOf(10, s);
    if (nl < 0) break;
    addLine(ix, buf, s, nl);
    s = nl + 1;
  }
  if (s < buf.length) ix.carry = buf.slice(s);
}

export function finishBuild(ix: Index): void {
  if (ix.carry) addLine(ix, ix.carry, 0, ix.carry.length);
  ix.carry = null;
  if (ix.pbLen) flushPiece(ix);
  flushStart(ix);
  ix.nameOff = ix.nameOff.slice(0, ix.n + 1);
  ix.fileDir = ix.fileDir.slice(0, ix.n);
  ix.sig = ix.sig.slice(0, ((ix.blocks() + 31) >> 5) * ix.W);
  ix.bmin = ix.bmin.slice(0, ix.blocks());
  ix.bmin2 = ix.bmin2.slice(0, ix.blocks());
  const nd = ix.nd;
  ix.dirOff = ix.dirOff.slice(0, nd + 1);
  ix.dirPar = ix.dirPar.slice(0, nd);
  ix.dirFirst = ix.dirFirst.slice(0, nd);
  ix.dirEnd = ix.dirEnd.slice(0, nd);
  ix.dirOwn0 = ix.dirOwn0.slice(0, nd);
  ix.dirOwn1 = ix.dirOwn1.slice(0, nd);
  ix.dirDepth = ix.dirDepth.slice(0, nd);
  ix.dirSeg = ix.dirSeg.slice(0, nd);
  ix.segOff = ix.segOff.slice(0, ix.ns + 1);
  syncDirs(ix);
  ix.hash.clear();
  ix.segMap.clear();
  ix.dirB = ix.dirBO = ix.pb = ix.pbO = new Uint8Array(0);
  ix.chain = new Int32Array(0);
  ix.done = true;
}

function addLine(ix: Index, buf: Uint8Array, s: number, e: number): void {
  if (e > s && buf[e - 1] === 13) e--;
  let sl = e - 1;
  while (sl >= s && buf[sl] !== 47) sl--;
  const de = sl + 1;
  if (de === e) return; // empty name / directory entry
  let d = ix.cur;
  if (de - s !== ix.dirOff[d + 1] - 1 - ix.dirOff[d] || !sameDir(ix, d, buf, s, de))
    d = ix.cur = addDir(ix, buf, s, de);
  const f = ix.n;
  // subtree contiguity (== input sorted by path): every ancestor's last file must be f-1
  for (let a = d; ; a = ix.dirPar[a]) {
    const end = ix.dirEnd[a];
    if (end !== f && end !== 0) ix.sorted = false;
    if (end === 0) ix.dirFirst[a] = f;
    ix.dirEnd[a] = f + 1;
    if (a === 0) break;
  }
  if (!ix.dirOwn1[d]) ix.dirOwn0[d] = f;
  ix.dirOwn1[d] = f + 1;
  const len = e - de;
  if (ix.pb.length < ix.pbLen + len + 1) {
    ix.pb = grow8(ix.pb, ix.pbLen + len + 1);
    ix.pbO = grow8(ix.pbO, ix.pb.length);
  }
  const bi = f >> ix.p.bs;
  const W = ix.W;
  if (ix.sig.length < ((bi >> 5) + 1) * W) ix.sig = grow32(ix.sig, ((bi >> 5) + 1) * W);
  if (ix.bmin.length <= bi) {
    const r = new Uint16Array(ix.bmin.length * 2);
    r.set(ix.bmin);
    ix.bmin = r;
    const r2 = new Uint16Array(r.length);
    r2.set(ix.bmin2);
    ix.bmin2 = r2;
  }
  const bv = Math.min(ix.dirDepth[d], 31) * 256 + Math.min(len, 255);
  if (!(f & (ix.B - 1)) || bv < ix.bmin[bi]) ix.bmin[bi] = bv;
  const sig = ix.sig;
  const base = (bi >> 5) * W;
  const bm = 1 << (bi & 31);
  const tri = ix.p.tri;
  const tsh = 32 - tri;
  const pb = ix.pb;
  const pbO = ix.pbO;
  let o = ix.pbLen;
  // class 0 is "start of name": (0, first char) is an exact bigram; prefixes of 1..4 chars
  // also go to the small hashed start table, where sorted neighbours share most of them
  const T0 = base + ix.T0;
  const ph = ix.pn * 4;
  let pk = 0;
  let sh = 0x811c9dc5;
  let p1 = 0;
  let p2 = 0;
  for (let i = de; i < e; i++) {
    let b = buf[i];
    pbO[o] = b;
    if (b > 64 && b < 91) {
      b |= 32;
      ix.pbUp = true;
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
      ix.pendH[ph + k] = startHash(pk, k);
    }
    if (tri && k > 1) sig[base + BIG + (Math.imul((p2 << 12) | g, 0x9e3779b1) >>> tsh)] |= bm;
    p2 = p1;
    p1 = c;
  }
  if (e > de) {
    const m = stemMix(sh);
    sig[T0 + (m & 1023)] |= bm;
    sig[T0 + ((m >>> 10) & 1023)] |= bm;
  }
  pb[o] = pbO[o] = 10;
  ix.pbLen = o + 1;
  if (ix.nameOff.length < f + 2) {
    ix.nameOff = grow32(ix.nameOff, f + 2);
    ix.fileDir = grow32(ix.fileDir, f + 2);
  }
  ix.nameOff[f + 1] = ix.gOff + ix.pbLen;
  ix.fileDir[f] = d;
  ix.pendC[ix.pn] = Math.min(len, 4);
  ix.pendV[ix.pn++] = bv;
  ix.n = f + 1;
  if (!(ix.n & (ix.B - 1))) flushStart(ix);
  if ((ix.n & (ix.PF - 1)) === 0) flushPiece(ix);
}

/** write the pending start-table bits of the current block: names at its smallest depth in
 *  the first half, deeper ones in the second; final: the block is complete */
export function flushStart(ix: Index, final = true): void {
  const pn = ix.pn;
  if (!pn) return;
  const bi = (ix.n - 1) >> ix.p.bs;
  const o = (bi >> 5) * ix.W + ix.S0;
  const bm = 1 << (bi & 31);
  const sig = ix.sig;
  if (ix.pendDirty) for (let x = 0; x < SBITS; x++) sig[o + x] &= ~bm;
  ix.pendDirty = !final;
  const d0 = ix.bmin[bi] >> 8;
  let m2 = final ? 0xffff : ix.bmin[bi];
  for (let j = 0; j < pn; j++) {
    const v = ix.pendV[j];
    const deep = v >> 8 > d0;
    if (deep && v < m2) m2 = v;
    for (let k = 0; k < ix.pendC[j]; k++) {
      const h = ix.pendH[j * 4 + k];
      if (!final || !deep) sig[o + h] |= bm;
      if (!final || deep) sig[o + SLEV + h] |= bm;
    }
  }
  ix.bmin2[bi] = m2;
  if (final) ix.pn = 0;
}

function flushPiece(ix: Index): void {
  ix.pieces.push(dec(ix.pb.subarray(0, ix.pbLen)));
  ix.piecesO.push(ix.pbUp ? dec(ix.pbO.subarray(0, ix.pbLen)) : null);
  ix.gOff += ix.pbLen;
  ix.pbLen = 0;
  ix.pbUp = false;
}
