// File-path search index. No DOM, no deps: runs in the worker and in node benches.
//
// Layout (all typed arrays / a few big strings, never one string per path):
//   pieces[k]   lowercase file names of files [k*PF, (k+1)*PF), each followed by "\n",
//               decoded with x-user-defined so string index == byte offset
//   nameOff     Uint32 byte offset of each name in the global name space (n+1 entries)
//   fileDir     Uint32 dir id of each file (input order, which is sorted by full path)
//   dirStr      every dir path ("a/b/") followed by "\n"; dir 0 is the root ""
//   dirOff/dirPar/dirDepth/dirFirst/dirEnd   per dir; dirs are created in preorder, so a
//               dir's subtree is a contiguous dir-id range and a contiguous file range
//   sig         per block of B files: W bits of bigram, trigram, name start and stem tables
//               (./signature.ts); a block is only scanned if it may contain the term.
//               Stored bit-sliced: word (group * W + bit) holds that bit for blocks
//               32 * group .. 32 * group + 31, so testing a term against every block reads a
//               few contiguous columns.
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
  p: Params;
  W: number;
  S0: number;
  T0: number;
  B: number;
  PF: number;
  n = 0;
  nameOff: U32Array = new Uint32Array(1 << 16);
  fileDir: U32Array = new Uint32Array(1 << 16);
  sig: U32Array = new Uint32Array(0);
  /** per block: smallest depth * 256 + name length of its files (bounds the rank key) */
  bmin: U16Array = new Uint16Array(1 << 10);
  /** per block: the same over its files deeper than its smallest depth (0xffff = none); not
   *  persisted, rebuilt on load */
  bmin2: U16Array = new Uint16Array(1 << 10);
  /** tests: never stop early (results must be identical either way) */
  exhaustive = false;
  pieces: string[] = [];
  // after load(): raw name bytes, decoded into pieces on first use
  nameB: Uint8Array | null = null;
  nameBO: Uint8Array | null = null;
  cold = 0;
  piecesO: (string | null)[] = [];
  sorted = true;
  done = false;
  nd = 0;
  dirOff: U32Array = new Uint32Array(1 << 12);
  dirPar: U32Array = new Uint32Array(1 << 12);
  dirFirst: U32Array = new Uint32Array(1 << 12);
  dirEnd: U32Array = new Uint32Array(1 << 12); // exclusive end of the subtree's file range
  // range from the first to past the last file directly in the dir (end 0 = none); not
  // persisted, rebuilt from fileDir on load
  dirOwn0: U32Array = new Uint32Array(1 << 12);
  dirOwn1: U32Array = new Uint32Array(1 << 12);
  dirDepth = new Uint8Array(1 << 12);
  dirStr = "";
  dirStrO: string | null = null;
  dirSeg: U32Array = new Uint32Array(1 << 12); // last path segment of each dir, as a segment id
  segStr = "\n"; // unique segments, "\n"-separated; seg 0 is the root's empty name
  segOff: U32Array = new Uint32Array(1 << 12);
  ns = 1;
  // build-only state
  pb = new Uint8Array(1 << 18);
  pbO = new Uint8Array(1 << 18);
  pbLen = 0;
  pbUp = false;
  gOff = 0; // global name byte offset at start of current piece
  dirB = new Uint8Array(1 << 16);
  dirBO = new Uint8Array(1 << 16);
  dirLen = 0;
  dirUp = false;
  hash = new Map<number, number>();
  chain = new Int32Array(1 << 12);
  segMap = new Map<string, number>();
  segParts: string[] = [];
  cur = 0;
  carry: Uint8Array | null = null;
  tailN = -1;
  tailS = "";
  tailO: string | null = null;
  dirN = -1;
  // start-table bits of the current block's files, written once its smallest depth is known
  pn = 0;
  pendH = new Uint8Array(4 << 6);
  pendC = new Uint8Array(1 << 6);
  pendV = new Uint16Array(1 << 6);
  pendDirty = false;
  subEnd: U32Array = new Uint32Array(0);
  // query scratch
  dm: U32Array = new Uint32Array(0);
  dc: U32Array = new Uint32Array(0);
  own: U32Array = new Uint32Array(0); // per dir: terms its own segment matches
  segDir0: U32Array = new Uint32Array(1); // dirs grouped by segment (CSR start per segment)
  segDirs: U32Array = new Uint32Array(0);
  last: {
    key: string;
    scope: number;
    n: number;
    blocks: U32Array;
    res: Result;
  } | null = null;

  constructor(params: Params = DEFAULT_PARAMS) {
    this.p = params;
    this.B = 1 << params.bs;
    this.S0 = BIGRAM_BITS + (params.tri ? 1 << params.tri : 0);
    this.T0 = this.S0 + START_BITS;
    this.W = this.T0 + STEM_BITS; // bits per block = words per 32-block group
    this.PF = 1 << (params.bs + params.ps);
    this.nd = 1; // root dir ""
    this.dirB[0] = 10;
    this.dirBO[0] = 10;
    this.dirLen = 1;
    this.dirOff[1] = 1;
    this.chain[0] = -1;
    this.hash.set(0x811c9dc5, 0);
    this.segOff[1] = 1;
    this.segMap.set("", 0);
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
  blocks(): number {
    return (this.n + this.B - 1) >> this.p.bs;
  }

  /** write the pending start-table bits of the current block: names at its smallest depth in
   *  the first half, deeper ones in the second; final: the block is complete */
  flushStart(final = true): void {
    flushStart(this, final);
  }

  /** dirStr + subtree ends, refreshed lazily while streaming (./dir-table.ts) */
  syncDirs(): void {
    syncDirs(this);
  }

  /** a piece's names (lowercased, and as written if different), and the global offset where
   *  they start (./names.ts) */
  piece(pieceId: number): [string, string | null, number] {
    return piece(this, pieceId);
  }

  // ---------------------------------------------------------------- persistence (./persist.ts)
  /** persistable form: a few scalars plus one list of typed arrays (the worker stores them as one Blob) */
  save(): Saved {
    return save(this);
  }

  /** the persisted Uint32 arrays; save() stores all but nameOff and fileDir (stored
   *  compactly) in this order, so the order is part of the stored format */
  u32s(): U32Array[] {
    return [
      this.nameOff,
      this.fileDir,
      this.sig,
      this.dirOff,
      this.dirSeg,
      this.segOff,
      this.dirPar,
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
      this.dirStr.length +
      (this.dirStrO?.length ?? 0) +
      (this.nameB?.length ?? 0) +
      (this.nameBO?.length ?? 0);
    for (const pieceText of this.pieces) size += pieceText?.length ?? 0;
    for (const pieceText of this.piecesO) size += pieceText?.length ?? 0;
    size += this.segStr.length;
    for (const array of [
      ...this.u32s(),
      this.dirOwn0,
      this.dirOwn1,
      this.bmin,
      this.bmin2,
      this.dirDepth,
      this.dm,
      this.dc,
      this.subEnd,
    ])
      size += array.byteLength;
    return size + this.pb.length * 2 + this.dirB.length * 2;
  }

  // ---------------------------------------------------------------- folders (./dir-table.ts)
  /** dir id of a folder path like "game/assets/" ("" = root), or -1 */
  findDir(path: string): number {
    return findDir(this, path);
  }

  passD = "";
  passOk = true;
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
