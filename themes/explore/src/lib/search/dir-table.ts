// The dir table: dirs are created in preorder while the list streams in (a dir's subtree is a
// contiguous dir-id range), found again by path hash, and looked up by path for scoped queries.
import type { Index } from "./search-index.ts";
import { dec, encode, grow8, grow32 } from "./text.ts";

export function sameDir(ix: Index, d: number, buf: Uint8Array, s: number, e: number): boolean {
  const db = ix.dirB;
  const o = ix.dirOff[d] - s;
  for (let i = e - 1; i >= s; i--) {
    let b = buf[i];
    if (b > 64 && b < 91) b |= 32;
    if (db[o + i] !== b) return false;
  }
  return true;
}

/** find or create dir buf[s,e) (ends with "/"), creating ancestors first */
export function addDir(ix: Index, buf: Uint8Array, s: number, e: number): number {
  let h = 0x811c9dc5;
  for (let i = s; i < e; i++) {
    let b = buf[i];
    if (b > 64 && b < 91) b |= 32;
    h = Math.imul(h ^ b, 16777619);
  }
  for (let d = ix.hash.get(h) ?? -1; d >= 0; d = ix.chain[d])
    if (ix.dirOff[d + 1] - 1 - ix.dirOff[d] === e - s && sameDir(ix, d, buf, s, e)) return d;
  let ps = e - 2;
  while (ps >= s && buf[ps] !== 47) ps--;
  const par = ps < s ? 0 : addDir(ix, buf, s, ps + 1);
  const d = ix.nd++;
  const cap = d + 2;
  if (ix.dirOff.length < cap) {
    ix.dirOff = grow32(ix.dirOff, cap);
    ix.dirPar = grow32(ix.dirPar, cap);
    ix.dirFirst = grow32(ix.dirFirst, cap);
    ix.dirEnd = grow32(ix.dirEnd, cap);
    ix.dirOwn0 = grow32(ix.dirOwn0, cap);
    ix.dirOwn1 = grow32(ix.dirOwn1, cap);
    ix.dirSeg = grow32(ix.dirSeg, cap);
    const dd = new Uint8Array(ix.dirOff.length);
    dd.set(ix.dirDepth);
    ix.dirDepth = dd;
    const ch = new Int32Array(ix.dirOff.length);
    ch.set(ix.chain);
    ix.chain = ch;
  }
  const len = e - s;
  ix.dirB = grow8(ix.dirB, ix.dirLen + len + 1);
  ix.dirBO = grow8(ix.dirBO, ix.dirB.length);
  let o = ix.dirLen;
  for (let i = s; i < e; i++) {
    let b = buf[i];
    ix.dirBO[o] = b;
    if (b > 64 && b < 91) {
      b |= 32;
      ix.dirUp = true;
    }
    ix.dirB[o++] = b;
  }
  ix.dirB[o] = ix.dirBO[o] = 10;
  ix.dirLen = o + 1;
  ix.dirOff[d + 1] = ix.dirLen;
  ix.dirPar[d] = par;
  ix.dirDepth[d] = ix.dirDepth[par] + 1;
  const seg = dec(ix.dirB.subarray(ix.dirOff[d] + ps + 1 - s, o - 1));
  let g = ix.segMap.get(seg);
  if (g === undefined) {
    g = ix.ns++;
    ix.segMap.set(seg, g);
    ix.segParts.push(seg);
    ix.segOff = grow32(ix.segOff, g + 2);
    ix.segOff[g + 1] = ix.segOff[g] + seg.length + 1;
  }
  ix.dirSeg[d] = g;
  ix.chain[d] = ix.hash.get(h) ?? -1;
  ix.hash.set(h, d);
  return d;
}

/** dirStr + subtree ends, refreshed lazily while streaming */
export function syncDirs(ix: Index): void {
  if (ix.dirN === ix.nd) return;
  const nd = ix.nd;
  if (!ix.done) {
    ix.dirStr = dec(ix.dirB.subarray(0, ix.dirLen));
    ix.dirStrO = ix.dirUp ? dec(ix.dirBO.subarray(0, ix.dirLen)) : null;
    if (ix.segParts.length) ix.segStr += `${ix.segParts.join("\n")}\n`;
    ix.segParts = [];
  }
  const se = new Uint32Array(nd);
  for (let d = 0; d < nd; d++) se[d] = d + 1;
  for (let d = nd - 1; d > 0; d--) if (se[d] > se[ix.dirPar[d]]) se[ix.dirPar[d]] = se[d];
  ix.subEnd = se;
  ix.dm = new Uint32Array(nd);
  ix.dc = new Uint32Array(nd);
  ix.own = new Uint32Array(nd);
  // dirs by segment, so a query touches only the dirs whose names match
  const ns = ix.ns;
  const ds = ix.dirSeg;
  const s0 = new Uint32Array(ns + 1);
  for (let d = 0; d < nd; d++) s0[ds[d] + 1]++;
  for (let g = 0; g < ns; g++) s0[g + 1] += s0[g];
  const at = s0.slice(0, ns);
  const sl = new Uint32Array(nd);
  for (let d = 0; d < nd; d++) sl[at[ds[d]]++] = d;
  ix.segDir0 = s0;
  ix.segDirs = sl;
  ix.dirN = nd;
}

/** dir id of a folder path like "game/assets/" ("" = root), or -1 */
export function findDir(ix: Index, path: string): number {
  syncDirs(ix);
  if (!path) return 0;
  const i = ix.dirStr.indexOf(`\n${encode(path)}\n`);
  if (i < 0) return -1;
  // dirs are "\n"-separated, so the match start is the end of the previous dir
  let lo = 0;
  let hi = ix.nd;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (ix.dirOff[m] <= i + 1) lo = m + 1;
    else hi = m;
  }
  return lo - 1;
}

/** true when a folder findDir() can't find yet never will: the list is complete, or it is
 *  sorted by path and the newest file already sorts past everything under `path` */
export function passed(ix: Index, path: string): boolean {
  if (ix.done) return true;
  if (!ix.sorted || !ix.n) return false;
  syncDirs(ix);
  const c = ix.cur;
  const d = ix.dirStr.slice(ix.dirOff[c], ix.dirOff[c + 1] - 1);
  // in a sorted list the newest file's dir only steps back to one of its own parents
  if (d < ix.passD && !ix.passD.startsWith(d)) ix.passOk = false;
  ix.passD = d;
  const p = encode(path);
  return ix.passOk && d > p && !d.startsWith(p);
}
