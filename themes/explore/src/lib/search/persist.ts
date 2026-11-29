// The persisted form of an index: what the worker stores in IndexedDB (as one Blob) and reads back.
// Name lengths become bytes and the file -> dir map becomes runs (they are 4 bytes per file in memory).
import type { Index } from "./index.ts";
import { dec, encInto } from "./text.ts";
import type { Saved, U8, U32 } from "./types.ts";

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

/** persistable form: a few scalars plus one list of typed arrays (the worker stores them as one Blob) */
export function save(ix: Index): Saved {
  if (!ix.done) throw new Error("not finished");
  const total = ix.nameOff[ix.n];
  const names = new Uint8Array(total);
  const hasO = ix.piecesO.some((x) => x);
  const namesO = hasO ? new Uint8Array(total) : null;
  for (let k = 0; k < ix.pieces.length; k++) {
    const [p, po, b] = ix.piece(k);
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
  const n = ix.n;
  const no = ix.nameOff;
  const fd = ix.fileDir;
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
    ...ix.u32s().slice(2),
    ix.bmin,
    ix.dirDepth,
    lens,
    names,
    bin(ix.dirStr),
    bin(ix.segStr),
  ];
  if (namesO) parts.push(namesO);
  if (ix.dirStrO) parts.push(bin(ix.dirStrO));
  return {
    meta: {
      p: ix.p,
      n: ix.n,
      nd: ix.nd,
      ns: ix.ns,
      sorted: ix.sorted,
      lens: parts.map((a) => a.length),
    },
    parts,
  };
}

/** inverse of save(): fills the fresh Index x; `buf` is the concatenation of save().parts. File names are decoded
 *  lazily per piece (or ahead of time by warm()), so this takes a few ms. */
export function restore(
  x: Index,
  meta: Saved["meta"],
  buf: ArrayBuffer,
): Index {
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
