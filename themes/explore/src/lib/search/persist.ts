// The persisted form of an index: what the worker stores in IndexedDB (as one Blob) and reads
// back. Name lengths become bytes and the file -> dir map becomes runs (they are 4 bytes per file
// in memory).
import type { Index } from "./search-index.ts";
import { decodeBytes, encodeBytesInto } from "./text.ts";
import type { Saved, U8Array, U32Array } from "./types.ts";

/** Name offsets from byte lengths (255: the next entry of `bigLengths`). */
function offsetsFromLengths(lengths: U8Array, bigLengths: U32Array): U32Array {
  const count = lengths.length;
  const offsets = new Uint32Array(count + 1);
  let offset = 0;
  let bigAt = 0;
  for (let file = 0; file < count; file++) {
    offsets[file] = offset;
    const length = lengths[file];
    offset += length === 255 ? bigLengths[bigAt++] : length;
  }
  offsets[count] = offset;
  return offsets;
}

/** fileDir from (first file, dir) runs. */
function dirsFromRuns(runs: U32Array, fileCount: number): U32Array {
  const fileDir = new Uint32Array(fileCount);
  for (let run = 0; run < runs.length; run += 2) {
    const runEnd = run + 2 < runs.length ? runs[run + 2] : fileCount;
    const dir = runs[run + 1];
    for (let file = runs[run]; file < runEnd; file++) fileDir[file] = dir;
  }
  return fileDir;
}

/** Persistable form: a few scalars plus one list of typed arrays (the worker stores them as one
 *  Blob). The part order is the stored format, read back in the same order by restore(). */
export function save(index: Index): Saved {
  if (!index.done) throw new Error("not finished");
  const total = index.nameOffsets[index.fileCount];
  const names = new Uint8Array(total);
  const hasOriginal = index.originalPieces.some((piece) => piece);
  const originalNames = hasOriginal ? new Uint8Array(total) : null;
  for (let k = 0; k < index.pieces.length; k++) {
    const [lower, original, offset] = index.piece(k);
    encodeBytesInto(lower, names, offset);
    if (originalNames) encodeBytesInto(original ?? lower, originalNames, offset);
  }
  const toBytes = (text: string) => {
    const bytes = new Uint8Array(text.length);
    encodeBytesInto(text, bytes, 0);
    return bytes;
  };
  // nameOffsets and fileDir are stored compactly (they are 4 bytes per file in memory):
  // name lengths as bytes (255 = look in bigLengths), and fileDir as (first file, dir) runs
  const fileCount = index.fileCount;
  const nameOffsets = index.nameOffsets;
  const fileDir = index.fileDir;
  const lengths = new Uint8Array(fileCount);
  const bigLengths: number[] = [];
  const runs: number[] = [];
  for (let file = 0; file < fileCount; file++) {
    const length = nameOffsets[file + 1] - nameOffsets[file];
    if (length < 255) lengths[file] = length;
    else {
      lengths[file] = 255;
      bigLengths.push(length);
    }
    if (!file || fileDir[file] !== fileDir[file - 1]) runs.push(file, fileDir[file]);
  }
  const parts: Saved["parts"] = [
    Uint32Array.from(runs),
    Uint32Array.from(bigLengths),
    ...index.u32Arrays().slice(2),
    index.blockMin,
    index.dirDepth,
    lengths,
    names,
    toBytes(index.dirPaths),
    toBytes(index.segmentText),
  ];
  if (originalNames) parts.push(originalNames);
  if (index.originalDirPaths) parts.push(toBytes(index.originalDirPaths));
  return {
    meta: {
      p: index.params,
      n: index.fileCount,
      nd: index.dirCount,
      ns: index.segmentCount,
      sorted: index.sorted,
      lens: parts.map((part) => part.length),
    },
    parts,
  };
}

/** Inverse of save(): fills the fresh `index`; `buffer` is the concatenation of save().parts.
 *  File names are decoded lazily per piece (or ahead of time by warm()), so this takes a few
 *  ms. */
export function restore(index: Index, meta: Saved["meta"], buffer: ArrayBuffer): Index {
  let at = 0;
  let partIndex = 0;
  const lengths = meta.lens;
  const nextU32s = () => {
    const part = new Uint32Array(buffer, at, lengths[partIndex]).slice();
    at += lengths[partIndex++] * 4;
    return part;
  };
  const nextBytes = () => {
    const part = new Uint8Array(buffer, at, lengths[partIndex]);
    at += lengths[partIndex++];
    return part;
  };
  index.fileCount = meta.n;
  index.dirCount = meta.nd;
  index.segmentCount = meta.ns;
  index.sorted = meta.sorted;
  const runs = nextU32s();
  const bigLengths = nextU32s();
  [
    index.signatures,
    index.dirOffsets,
    index.dirSegment,
    index.segmentOffsets,
    index.dirParent,
    index.dirFirst,
    index.dirEnd,
  ] = index.u32Arrays().slice(2).map(nextU32s);
  index.blockMin = new Uint16Array(buffer, at, lengths[partIndex]).slice();
  at += lengths[partIndex++] * 2;
  index.dirDepth = nextBytes().slice();
  index.nameOffsets = offsetsFromLengths(nextBytes(), bigLengths);
  index.fileDir = dirsFromRuns(runs, index.fileCount);
  index.nameBytes = nextBytes();
  index.dirPaths = decodeBytes(nextBytes());
  index.segmentText = decodeBytes(nextBytes());
  if (partIndex < lengths.length) index.originalNameBytes = nextBytes();
  if (partIndex < lengths.length) index.originalDirPaths = decodeBytes(nextBytes());
  const pieceCount = Math.ceil(index.fileCount / index.filesPerPiece);
  index.pieces = new Array(pieceCount);
  index.originalPieces = new Array(pieceCount).fill(null);
  index.coldPieces = pieceCount;
  index.done = true;
  index.dirByHash.clear();
  index.dirBytes =
    index.originalDirBytes =
    index.pieceBytes =
    index.originalPieceBytes =
      new Uint8Array(0);
  const ownStart = new Uint32Array(index.dirCount);
  const ownEnd = new Uint32Array(index.dirCount);
  const fileDir = index.fileDir;
  for (let file = 0; file < index.fileCount; file++) {
    const dir = fileDir[file];
    if (!ownEnd[dir]) ownStart[dir] = file;
    ownEnd[dir] = file + 1;
  }
  index.dirOwnFirst = ownStart;
  index.dirOwnEnd = ownEnd;
  // blockDeepMin: smallest depth * 256 + length among each block's files below its smallest depth
  const deeperMins = new Uint16Array(index.blockMin.length).fill(0xffff);
  const nameOffsets = index.nameOffsets;
  const depths = index.dirDepth;
  for (let file = 0; file < index.fileCount; file++) {
    const block = file >> index.params.bs;
    const depthAndLength =
      Math.min(depths[fileDir[file]], 31) * 256 +
      Math.min(nameOffsets[file + 1] - nameOffsets[file] - 1, 255);
    if (depthAndLength >> 8 > index.blockMin[block] >> 8 && depthAndLength < deeperMins[block])
      deeperMins[block] = depthAndLength;
  }
  index.blockDeepMin = deeperMins;
  index.syncDirs();
  return index;
}
