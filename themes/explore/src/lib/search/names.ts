// File names, stored as pieces of PF names each. A loaded index keeps the raw bytes and decodes
// a piece on first use; the piece still being built is decoded from the build buffer.
import type { Index } from "./search-index.ts";
import { dec } from "./text.ts";

/** string holding file f's name, and the global offset where that string starts */
export function piece(ix: Index, k: number): [string, string | null, number] {
  if (k < ix.pieces.length) {
    const b = ix.nameOff[k * ix.PF];
    if (ix.pieces[k] === undefined && ix.nameB) {
      const e = ix.nameOff[Math.min(ix.n, (k + 1) * ix.PF)];
      ix.pieces[k] = dec(ix.nameB.subarray(b, e));
      if (ix.nameBO) ix.piecesO[k] = dec(ix.nameBO.subarray(b, e));
      if (!--ix.cold) ix.nameB = ix.nameBO = null; // let the loaded buffer go
    }
    return [ix.pieces[k], ix.piecesO[k], b];
  }
  if (ix.tailN !== ix.n) {
    ix.tailS = dec(ix.pb.subarray(0, ix.pbLen));
    ix.tailO = ix.pbUp ? dec(ix.pbO.subarray(0, ix.pbLen)) : null;
    ix.tailN = ix.n;
  }
  return [ix.tailS, ix.tailO, ix.gOff];
}

/** decode not-yet-decoded name pieces for up to `ms`; true when none are left */
export function warm(ix: Index, ms: number): boolean {
  const end = performance.now() + ms;
  for (let k = 0; k < ix.pieces.length && ix.cold; k++) {
    if (ix.pieces[k] === undefined) piece(ix, k);
    if (performance.now() > end) break;
  }
  return !ix.cold;
}
