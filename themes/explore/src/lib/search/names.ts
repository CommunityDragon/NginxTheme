// File names, stored as pieces of PF names each. A loaded index keeps the raw bytes and decodes
// a piece on first use; the piece still being built is decoded from the build buffer.
import type { Index } from "./search-index.ts";
import { decodeBytes } from "./text.ts";

/** The piece string holding a piece's names (lowercased, then as written when that differs),
 *  and the global byte offset where it starts. Past the last piece: the one being built. */
export function piece(index: Index, pieceId: number): [string, string | null, number] {
  if (pieceId < index.pieces.length) {
    const start = index.nameOff[pieceId * index.PF];
    if (index.pieces[pieceId] === undefined && index.nameB) {
      const end = index.nameOff[Math.min(index.n, (pieceId + 1) * index.PF)];
      index.pieces[pieceId] = decodeBytes(index.nameB.subarray(start, end));
      if (index.nameBO) index.piecesO[pieceId] = decodeBytes(index.nameBO.subarray(start, end));
      if (!--index.cold) index.nameB = index.nameBO = null; // let the loaded buffer go
    }
    return [index.pieces[pieceId], index.piecesO[pieceId], start];
  }
  if (index.tailN !== index.n) {
    index.tailS = decodeBytes(index.pb.subarray(0, index.pbLen));
    index.tailO = index.pbUp ? decodeBytes(index.pbO.subarray(0, index.pbLen)) : null;
    index.tailN = index.n;
  }
  return [index.tailS, index.tailO, index.gOff];
}

/** Decode not-yet-decoded name pieces for up to `ms`; true when none are left. */
export function warm(index: Index, ms: number): boolean {
  const end = performance.now() + ms;
  for (let k = 0; k < index.pieces.length && index.cold; k++) {
    if (index.pieces[k] === undefined) piece(index, k);
    if (performance.now() > end) break;
  }
  return !index.cold;
}
