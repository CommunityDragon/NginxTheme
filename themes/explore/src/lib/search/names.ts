// File names, stored as pieces of filesPerPiece names each. A loaded index keeps the raw bytes
// and decodes a piece on first use; the piece still being built is decoded from the build buffer.
import type { Index } from "./search-index.ts";
import { decodeBytes } from "./text.ts";

/** The piece string holding a piece's names (lowercased, then as written when that differs),
 *  and the global byte offset where it starts. Past the last piece: the one being built. */
export function piece(index: Index, pieceId: number): [string, string | null, number] {
  if (pieceId < index.pieces.length) {
    const start = index.nameOffsets[pieceId * index.filesPerPiece];
    if (index.pieces[pieceId] === undefined && index.nameBytes) {
      const end = index.nameOffsets[Math.min(index.fileCount, (pieceId + 1) * index.filesPerPiece)];
      index.pieces[pieceId] = decodeBytes(index.nameBytes.subarray(start, end));
      if (index.originalNameBytes) {
        index.originalPieces[pieceId] = decodeBytes(index.originalNameBytes.subarray(start, end));
      }
      // the last cold piece: let the loaded buffer go
      index.coldPieces--;
      if (index.coldPieces === 0) {
        index.nameBytes = null;
        index.originalNameBytes = null;
      }
    }
    return [index.pieces[pieceId], index.originalPieces[pieceId], start];
  }
  if (index.tailFileCount !== index.fileCount) {
    index.tailNames = decodeBytes(index.pieceBytes.subarray(0, index.pieceLength));
    index.originalTailNames = index.pieceHasUpper
      ? decodeBytes(index.originalPieceBytes.subarray(0, index.pieceLength))
      : null;
    index.tailFileCount = index.fileCount;
  }
  return [index.tailNames, index.originalTailNames, index.pieceStart];
}

/** Decode not-yet-decoded name pieces for up to `ms`; true when none are left. */
export function warm(index: Index, ms: number): boolean {
  const end = performance.now() + ms;
  for (let k = 0; k < index.pieces.length && index.coldPieces; k++) {
    if (index.pieces[k] === undefined) {
      piece(index, k);
    }
    if (performance.now() > end) {
      break;
    }
  }
  return !index.coldPieces;
}
