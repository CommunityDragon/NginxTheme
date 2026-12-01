// File-path search index. No DOM, no deps: runs in the worker and in node benches.
//
// Layout (all typed arrays / a few big strings, never one string per path):
//   pieces[k]     lowercase file names of files [k * filesPerPiece, (k + 1) * filesPerPiece),
//                 each followed by "\n", decoded with x-user-defined so string index == byte
//                 offset
//   nameOffsets   Uint32 byte offset of each name in the global name space (fileCount + 1)
//   fileDir       Uint32 dir id of each file (input order, which is sorted by full path)
//   dirPaths      every dir path ("a/b/") followed by "\n"; dir 0 is the root ""
//   dirOffsets/dirParent/dirDepth/dirFirst/dirEnd   per dir; dirs are created in preorder, so
//                 a dir's subtree is a contiguous dir-id range and a contiguous file range
//   signatures    per block of blockSize files: signatureBits bits of bigram, trigram, name
//                 start and stem tables (./signature.ts); a block is only scanned if it may
//                 contain the term. Stored bit-sliced: word (group * signatureBits + bit) holds
//                 that bit for blocks 32 * group .. 32 * group + 31, so testing a term against
//                 every block reads a few contiguous columns.
import { finishBuild, flushStart, pushBytes } from "./build.ts";
import { findDir, passed, syncDirs } from "./dir-table.ts";
import { piece, warm } from "./names.ts";
import { restore, save } from "./persist.ts";
import { search } from "./query.ts";
import { BIGRAM_BITS, DEFAULT_PARAMS, START_BITS, STEM_BITS } from "./signature.ts";
import type { Params, Result, Saved, Snap, U16Array, U32Array } from "./types.ts";

export { DEFAULT_PARAMS } from "./signature.ts";
export type { Hit, Params, Result, Saved, Snap } from "./types.ts";

/** A file-path index: built from the streamed list, saved and restored, and searched. */
export class Index {
  /** block size, trigram table size and piece size, as powers of two (persisted as is) */
  params: Params;
  /** bits in one block's signature, which is also the words per 32-block group */
  signatureBits: number;
  /** first bit of the name start table (after the bigram and trigram tables) */
  startTableOffset: number;
  /** first bit of the stem table (after the start table) */
  stemTableOffset: number;
  /** files per block (2^params.bs) */
  blockSize: number;
  /** files per name piece (2^(params.bs + params.ps)) */
  filesPerPiece: number;
  fileCount = 0;
  nameOffsets: U32Array = new Uint32Array(1 << 16);
  fileDir: U32Array = new Uint32Array(1 << 16);
  signatures: U32Array = new Uint32Array(0);
  /** per block: smallest depth * 256 + name length of its files (bounds the rank key) */
  blockMin: U16Array = new Uint16Array(1 << 10);
  /** per block: the same over its files deeper than its smallest depth (0xffff = none); not
   *  persisted, rebuilt on load */
  blockDeepMin: U16Array = new Uint16Array(1 << 10);
  /** tests: never stop early (results must be identical either way) */
  exhaustive = false;
  /** lowercase names per piece (see the layout above); empty slots after load() are decoded
   *  lazily */
  pieces: string[] = [];
  // after load(): raw name bytes, decoded into pieces on first use
  nameBytes: Uint8Array | null = null;
  originalNameBytes: Uint8Array | null = null;
  /** pieces not decoded yet; at 0 the loaded name bytes are released */
  coldPieces = 0;
  /** per piece: the names as written, or null when lowercasing changed nothing */
  originalPieces: (string | null)[] = [];
  /** the list arrived sorted by path, so a dir's files form one contiguous range */
  sorted = true;
  /** the whole list has been pushed (finish() ran or the index was loaded) */
  done = false;
  dirCount = 0;
  dirOffsets: U32Array = new Uint32Array(1 << 12);
  dirParent: U32Array = new Uint32Array(1 << 12);
  dirFirst: U32Array = new Uint32Array(1 << 12);
  dirEnd: U32Array = new Uint32Array(1 << 12); // exclusive end of the subtree's file range
  // range from the first to past the last file directly in the dir (end 0 = none); not
  // persisted, rebuilt from fileDir on load
  dirOwnFirst: U32Array = new Uint32Array(1 << 12);
  dirOwnEnd: U32Array = new Uint32Array(1 << 12);
  dirDepth = new Uint8Array(1 << 12);
  /** every dir path followed by "\n", lowercased; originalDirPaths: as written, if different */
  dirPaths = "";
  originalDirPaths: string | null = null;
  dirSegment: U32Array = new Uint32Array(1 << 12); // last path segment of each dir, as a segment id
  segmentText = "\n"; // unique segments, "\n"-separated; seg 0 is the root's empty name
  segmentOffsets: U32Array = new Uint32Array(1 << 12);
  segmentCount = 1;
  // build-only state
  pieceBytes = new Uint8Array(1 << 18);
  originalPieceBytes = new Uint8Array(1 << 18);
  pieceLength = 0;
  pieceHasUpper = false;
  pieceStart = 0; // global name byte offset at start of current piece
  dirBytes = new Uint8Array(1 << 16);
  originalDirBytes = new Uint8Array(1 << 16);
  dirBytesLength = 0;
  dirsHaveUpper = false;
  dirByHash = new Map<number, number>();
  hashChain = new Int32Array(1 << 12);
  segmentIds = new Map<string, number>();
  newSegments: string[] = [];
  currentDir = 0;
  /** bytes of a line split across two pushed chunks */
  carry: Uint8Array | null = null;
  // the unfinished piece's names, decoded for queries during streaming (at tailFileCount files)
  tailFileCount = -1;
  tailNames = "";
  originalTailNames: string | null = null;
  /** dirCount when dirPaths and subtreeEndDir were last refreshed by syncDirs() */
  syncedDirCount = -1;
  // start-table bits of the current block's files, written once its smallest depth is known
  pendingCount = 0;
  pendingStartSlots = new Uint8Array(4 << 6);
  pendingPrefixCounts = new Uint8Array(1 << 6);
  pendingDepthLengths = new Uint16Array(1 << 6);
  /** the current block's start bits were written before it was complete, so the next flush
   *  clears them first */
  startBitsProvisional = false;
  /** per dir: the exclusive end of its subtree's dir-id range */
  subtreeEndDir: U32Array = new Uint32Array(0);
  // query scratch
  /** per dir: bit t set when term t matches the dir's path (own segment or an ancestor's) */
  dirMatches: U32Array = new Uint32Array(0);
  /** per dir: bit t set when the dir ends with "/" term t's head (see ./query-dirs.ts) */
  headDirMatches: U32Array = new Uint32Array(0);
  ownMatches: U32Array = new Uint32Array(0); // per dir: terms its own segment matches
  segmentDirStart: U32Array = new Uint32Array(1); // dirs grouped by segment (CSR start per segment)
  dirsBySegment: U32Array = new Uint32Array(0);
  /** the previous query's key and result, returned as is when the same query runs again over
   *  the same files (blocks: its candidate blocks) */
  lastQuery: {
    key: string;
    scope: number;
    fileCount: number;
    blocks: U32Array;
    result: Result;
  } | null = null;

  constructor(params: Params = DEFAULT_PARAMS) {
    this.params = params;
    this.blockSize = 1 << params.bs;
    this.startTableOffset = BIGRAM_BITS + (params.tri ? 1 << params.tri : 0);
    this.stemTableOffset = this.startTableOffset + START_BITS;
    // bits per block = words per 32-block group
    this.signatureBits = this.stemTableOffset + STEM_BITS;
    this.filesPerPiece = 1 << (params.bs + params.ps);
    this.dirCount = 1; // root dir ""
    this.dirBytes[0] = 10;
    this.originalDirBytes[0] = 10;
    this.dirBytesLength = 1;
    this.dirOffsets[1] = 1;
    this.hashChain[0] = -1;
    this.dirByHash.set(0x811c9dc5, 0);
    this.segmentOffsets[1] = 1;
    this.segmentIds.set("", 0);
  }

  // ---------------------------------------------------------------- build (./build.ts)
  /** feed raw bytes of files.exported.txt; may split lines anywhere */
  push(chunk: Uint8Array): void {
    pushBytes(this, chunk);
  }

  /** the list is complete: flush and trim (./build.ts) */
  finish(): void {
    finishBuild(this);
  }

  /** number of blocks (the last one may be partial) */
  blockCount(): number {
    return (this.fileCount + this.blockSize - 1) >> this.params.bs;
  }

  /** write the pending start-table bits of the current block: names at its smallest depth in
   *  the first half, deeper ones in the second; final: the block is complete */
  flushStart(final = true): void {
    flushStart(this, final);
  }

  /** dirPaths + subtree ends, refreshed lazily while streaming (./dir-table.ts) */
  syncDirs(): void {
    syncDirs(this);
  }

  /** a piece's names (lowercased, and as written if different), and the global offset where
   *  they start (./names.ts) */
  piece(pieceId: number): [string, string | null, number] {
    return piece(this, pieceId);
  }

  // ---------------------------------------------------------------- persistence (./persist.ts)
  /** persistable form: a few scalars plus one list of typed arrays (the worker stores them as
   *  one Blob) */
  save(): Saved {
    return save(this);
  }

  /** the persisted Uint32 arrays; save() stores all but nameOffsets and fileDir (stored
   *  compactly) in this order, so the order is part of the stored format */
  u32Arrays(): U32Array[] {
    return [
      this.nameOffsets,
      this.fileDir,
      this.signatures,
      this.dirOffsets,
      this.dirSegment,
      this.segmentOffsets,
      this.dirParent,
      this.dirFirst,
      this.dirEnd,
    ];
  }

  /** inverse of save(). File names are decoded lazily per piece (or ahead of time by warm()),
   *  so this takes a few ms. */
  static load(meta: Saved["meta"], buffer: ArrayBuffer): Index {
    return restore(new Index(meta.p), meta, buffer);
  }

  /** decode not-yet-decoded name pieces for up to `ms`; true when none are left */
  warm(ms: number): boolean {
    return warm(this, ms);
  }

  /** approximate bytes held */
  bytes(): number {
    let size =
      this.dirPaths.length +
      (this.originalDirPaths?.length ?? 0) +
      (this.nameBytes?.length ?? 0) +
      (this.originalNameBytes?.length ?? 0);

    for (const pieceText of this.pieces) size += pieceText?.length ?? 0;
    for (const pieceText of this.originalPieces) size += pieceText?.length ?? 0;
    size += this.segmentText.length;

    for (const array of [
      ...this.u32Arrays(),
      this.dirOwnFirst,
      this.dirOwnEnd,
      this.blockMin,
      this.blockDeepMin,
      this.dirDepth,
      this.dirMatches,
      this.headDirMatches,
      this.subtreeEndDir,
    ])
      size += array.byteLength;

    return size + this.pieceBytes.length * 2 + this.dirBytes.length * 2;
  }

  // ---------------------------------------------------------------- folders (./dir-table.ts)
  /** dir id of a folder path like "game/assets/" ("" = root), or -1 */
  findDir(path: string): number {
    return findDir(this, path);
  }

  /** the newest file's dir as passed() last saw it */
  lastSeenDir = "";
  /** false once a file arrived out of path order, so passed() can no longer rule folders out */
  pathOrderHolds = true;
  /** true when a folder findDir() can't find yet never will: the list is complete, or it is
   *  sorted by path and the newest file already sorts past everything under `path` */
  passed(path: string): boolean {
    return passed(this, path);
  }

  // ---------------------------------------------------------------- query (./query.ts)
  /** run a query; a generator so the worker can slice it and drop it when stale.
   *  During the scan it yields functions that snapshot the current top hits. */
  search(query: string, scopeDir = 0, limit = 50): Generator<Snap | undefined, Result, void> {
    return search(this, query, scopeDir, limit);
  }
}
