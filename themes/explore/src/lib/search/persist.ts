// The persisted form of an index: what the worker stores in IndexedDB (as one Blob) and reads
// back. Name lengths become bytes and the file -> dir map becomes runs (they are 4 bytes per file
// in memory).
import type { Index } from "./search-index.ts";
import { decodeBytes, encodeBytesInto } from "./text.ts";
import type { Saved, U8Array, U16Array, U32Array } from "./types.ts";

/** a stored name length that does not fit a byte: the length is the next entry of bigLengths */
const BIG_LENGTH = 255;

/** Name offsets from byte lengths (BIG_LENGTH: the next entry of `bigLengths`). */
function offsetsFromLengths(lengths: U8Array, bigLengths: U32Array): U32Array {
  const count = lengths.length;
  const offsets = new Uint32Array(count + 1);
  let offset = 0;
  let bigAt = 0;
  for (let file = 0; file < count; file++) {
    offsets[file] = offset;
    const length = lengths[file];
    if (length === BIG_LENGTH) {
      offset += bigLengths[bigAt];
      bigAt++;
    } else {
      offset += length;
    }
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
    for (let file = runs[run]; file < runEnd; file++) {
      fileDir[file] = dir;
    }
  }
  return fileDir;
}

/** Persistable form: a few scalars plus one list of typed arrays (the worker stores them as one
 *  Blob). The part order is the stored format, read back in the same order by restore(). */
export function save(index: Index): Saved {
  if (!index.done) {
    throw new Error("not finished");
  }

  const total = index.nameOffsets[index.fileCount];
  const names = new Uint8Array(total);
  const hasOriginal = index.originalPieces.some((piece) => piece);
  const originalNames = hasOriginal ? new Uint8Array(total) : null;
  for (let k = 0; k < index.pieces.length; k++) {
    const [lower, original, offset] = index.piece(k);
    encodeBytesInto(lower, names, offset);
    if (originalNames) {
      encodeBytesInto(original ?? lower, originalNames, offset);
    }
  }

  const toBytes = (text: string) => {
    const bytes = new Uint8Array(text.length);
    encodeBytesInto(text, bytes, 0);
    return bytes;
  };

  // nameOffsets and fileDir are stored compactly (they are 4 bytes per file in memory):
  // name lengths as bytes (BIG_LENGTH = look in bigLengths), and fileDir as (first file, dir) runs
  const fileCount = index.fileCount;
  const nameOffsets = index.nameOffsets;
  const fileDir = index.fileDir;
  const lengths = new Uint8Array(fileCount);
  const bigLengths: number[] = [];
  const runs: number[] = [];
  for (let file = 0; file < fileCount; file++) {
    const length = nameOffsets[file + 1] - nameOffsets[file];
    if (length < BIG_LENGTH) {
      lengths[file] = length;
    } else {
      lengths[file] = BIG_LENGTH;
      bigLengths.push(length);
    }
    if (!file || fileDir[file] !== fileDir[file - 1]) {
      runs.push(file, fileDir[file]);
    }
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
  if (originalNames) {
    parts.push(originalNames);
  }
  if (index.originalDirPaths) {
    parts.push(toBytes(index.originalDirPaths));
  }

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
  index.fileCount = meta.n;
  index.dirCount = meta.nd;
  index.segmentCount = meta.ns;
  index.sorted = meta.sorted;
  readParts(index, partReader(buffer, meta.lens));
  clearBuildState(index);
  fillOwnFiles(index);
  index.blockDeepMin = blockDeepMins(index);
  index.syncDirs();
  return index;
}

/** save()'s parts, in its order */
function readParts(index: Index, parts: PartReader) {
  const runs = parts.u32s();
  const bigLengths = parts.u32s();
  [
    index.signatures,
    index.dirOffsets,
    index.dirSegment,
    index.segmentOffsets,
    index.dirParent,
    index.dirFirst,
    index.dirEnd,
  ] = index
    .u32Arrays()
    .slice(2)
    .map(() => parts.u32s());

  index.blockMin = parts.u16s();
  index.dirDepth = parts.bytes().slice();
  index.nameOffsets = offsetsFromLengths(parts.bytes(), bigLengths);
  index.fileDir = dirsFromRuns(runs, index.fileCount);
  index.nameBytes = parts.bytes();
  index.dirPaths = decodeBytes(parts.bytes());
  index.segmentText = decodeBytes(parts.bytes());

  // the original-case names and dir paths, saved only when some name has upper case
  if (parts.hasMore()) {
    index.originalNameBytes = parts.bytes();
  }
  if (parts.hasMore()) {
    index.originalDirPaths = decodeBytes(parts.bytes());
  }
}

interface PartReader {
  /** the next part as a copy (aligned, owned) */
  u32s(): U32Array;
  u16s(): U16Array;
  /** the next part as a view into the buffer */
  bytes(): U8Array;
  hasMore(): boolean;
}

/** reads `buffer`'s parts one after another; `lengths` holds each part's item count */
function partReader(buffer: ArrayBuffer, lengths: number[]): PartReader {
  let at = 0;
  let partIndex = 0;
  /** the next part's byte offset and item count; moves past it */
  function next(bytesPerItem: number) {
    const start = at;
    const length = lengths[partIndex];
    at += length * bytesPerItem;
    partIndex += 1;
    return { start, length };
  }
  return {
    u32s() {
      const { start, length } = next(4);
      return new Uint32Array(buffer, start, length).slice();
    },
    u16s() {
      const { start, length } = next(2);
      return new Uint16Array(buffer, start, length).slice();
    },
    bytes() {
      const { start, length } = next(1);
      return new Uint8Array(buffer, start, length);
    },
    hasMore: () => partIndex < lengths.length,
  };
}

/** a restored index is done building: no build buffers, its pieces decoded on demand */
function clearBuildState(index: Index) {
  const pieceCount = Math.ceil(index.fileCount / index.filesPerPiece);
  index.pieces = new Array(pieceCount);
  index.originalPieces = new Array(pieceCount).fill(null);
  index.coldPieces = pieceCount;
  index.done = true;
  index.dirByHash.clear();
  const empty = new Uint8Array(0);
  index.dirBytes = empty;
  index.originalDirBytes = empty;
  index.pieceBytes = empty;
  index.originalPieceBytes = empty;
}

/** each dir's own files, first to end (a dir's files sit together) */
function fillOwnFiles(index: Index) {
  const ownStart = new Uint32Array(index.dirCount);
  const ownEnd = new Uint32Array(index.dirCount);
  const fileDir = index.fileDir;
  for (let file = 0; file < index.fileCount; file++) {
    const dir = fileDir[file];
    if (ownEnd[dir] === 0) {
      ownStart[dir] = file;
    }
    ownEnd[dir] = file + 1;
  }
  index.dirOwnFirst = ownStart;
  index.dirOwnEnd = ownEnd;
}

/** blockDeepMin: smallest depth * 256 + length among each block's files below its smallest depth */
function blockDeepMins(index: Index) {
  const deeperMins = new Uint16Array(index.blockMin.length).fill(0xffff);
  const nameOffsets = index.nameOffsets;
  const depths = index.dirDepth;
  const fileDir = index.fileDir;
  for (let file = 0; file < index.fileCount; file++) {
    const block = file >> index.params.bs;
    const depthAndLength =
      Math.min(depths[fileDir[file]], 31) * 256 +
      Math.min(nameOffsets[file + 1] - nameOffsets[file] - 1, 255);
    const isDeeper = depthAndLength >> 8 > index.blockMin[block] >> 8;
    if (isDeeper && depthAndLength < deeperMins[block]) {
      deeperMins[block] = depthAndLength;
    }
  }
  return deeperMins;
}
