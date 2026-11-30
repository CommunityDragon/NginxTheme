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
  const total = index.nameOff[index.n];
  const names = new Uint8Array(total);
  const hasOriginal = index.piecesO.some((piece) => piece);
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
  // nameOff and fileDir are stored compactly (they are 4 bytes per file in memory):
  // name lengths as bytes (255 = look in bigLengths), and fileDir as (first file, dir) runs
  const fileCount = index.n;
  const nameOffsets = index.nameOff;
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
    ...index.u32s().slice(2),
    index.bmin,
    index.dirDepth,
    lengths,
    names,
    toBytes(index.dirStr),
    toBytes(index.segStr),
  ];
  if (originalNames) parts.push(originalNames);
  if (index.dirStrO) parts.push(toBytes(index.dirStrO));
  return {
    meta: {
      p: index.p,
      n: index.n,
      nd: index.nd,
      ns: index.ns,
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
  index.n = meta.n;
  index.nd = meta.nd;
  index.ns = meta.ns;
  index.sorted = meta.sorted;
  const runs = nextU32s();
  const bigLengths = nextU32s();
  [
    index.sig,
    index.dirOff,
    index.dirSeg,
    index.segOff,
    index.dirPar,
    index.dirFirst,
    index.dirEnd,
  ] = index.u32s().slice(2).map(nextU32s);
  index.bmin = new Uint16Array(buffer, at, lengths[partIndex]).slice();
  at += lengths[partIndex++] * 2;
  index.dirDepth = nextBytes().slice();
  index.nameOff = offsetsFromLengths(nextBytes(), bigLengths);
  index.fileDir = dirsFromRuns(runs, index.n);
  index.nameB = nextBytes();
  index.dirStr = decodeBytes(nextBytes());
  index.segStr = decodeBytes(nextBytes());
  if (partIndex < lengths.length) index.nameBO = nextBytes();
  if (partIndex < lengths.length) index.dirStrO = decodeBytes(nextBytes());
  const pieceCount = Math.ceil(index.n / index.PF);
  index.pieces = new Array(pieceCount);
  index.piecesO = new Array(pieceCount).fill(null);
  index.cold = pieceCount;
  index.done = true;
  index.hash.clear();
  index.dirB = index.dirBO = index.pb = index.pbO = new Uint8Array(0);
  const ownStart = new Uint32Array(index.nd);
  const ownEnd = new Uint32Array(index.nd);
  const fileDir = index.fileDir;
  for (let file = 0; file < index.n; file++) {
    const dir = fileDir[file];
    if (!ownEnd[dir]) ownStart[dir] = file;
    ownEnd[dir] = file + 1;
  }
  index.dirOwn0 = ownStart;
  index.dirOwn1 = ownEnd;
  // bmin2: smallest depth * 256 + length among each block's files below its smallest depth
  const deeperMins = new Uint16Array(index.bmin.length).fill(0xffff);
  const nameOffsets = index.nameOff;
  const depths = index.dirDepth;
  for (let file = 0; file < index.n; file++) {
    const block = file >> index.p.bs;
    const depthAndLength =
      Math.min(depths[fileDir[file]], 31) * 256 +
      Math.min(nameOffsets[file + 1] - nameOffsets[file] - 1, 255);
    if (depthAndLength >> 8 > index.bmin[block] >> 8 && depthAndLength < deeperMins[block])
      deeperMins[block] = depthAndLength;
  }
  index.bmin2 = deeperMins;
  index.syncDirs();
  return index;
}
