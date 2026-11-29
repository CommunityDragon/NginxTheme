// The search index: building it and searching it, with no DOM, so it runs in the worker
// (worker.ts), which also stores it in IndexedDB. This file holds its types. Type-only: nothing
// here is emitted.
//
// Every path in files.exported.txt becomes an "item": every folder (each ancestor of a file
// included) and every file, each with a parent folder and a name. A file's full path is its
// folder's path plus its name, so each folder path and each distinct name is stored only once.
//
// The layout is all typed arrays and strings, so it stores in IndexedDB and loads instantly. The
// Built interface below documents each field. In short:
//  - Folders are sorted by path (folderSortKey), so a folder's subtree is the id range
//    [folder, dirEnd[folder]). Files are grouped by folder in that same order, so the files of a
//    subtree are one contiguous range too (this is what makes "search in this folder" cheap).
//  - The unique names live in one string, '\n' after each: name n is
//    names[nameOff[n] .. nameOff[n + 1] - 1).
//
// The modules, in the order they run:
//   format.ts      FORMAT, the version of the stored layout
//   text.ts        the Latin-1 decoder
//   u32.ts         Uint32List, a growable Uint32Array
//   intern.ts      Interner, which stores each name once
//   build.ts       folderSortKey, the folder order; builder(): files.exported.txt -> Built
//   open.ts        open(): Built -> Index
//   lookup.ts      the folder and offset lookups the search uses
//   path-query.ts  pathQuery(): the full-path search the worker answers with
// The worker imports format.ts, build.ts, open.ts and path-query.ts, in that order. Rollup lays
// modules out in the order they are imported, so reordering those imports, or the imports in each
// module, changes the order of the code in the built worker.
//
// IndexedDB: database `raw-search`, version 1, with one object store `s`. Key `m` holds the
// IndexMeta of every stored patch, and key `d:<patch>` holds that patch's Built index.
//
// The field names of Built and IndexMeta are the stored format, so they must not change (raise
// FORMAT in format.ts when their meaning does). Index and the query results are never stored.
// Indexes stored by older builds may carry fields that are no longer built (the token dictionary
// of the removed ranked search); nothing reads them, so they need no new FORMAT.
//
// Numbering used throughout:
//  - Folder ids 0 .. nDirs - 1, in sorted path order; folder 0 is the patch root.
//  - Item ids: items 0 .. nDirs - 1 are the folders (item id = folder id), and items
//    nDirs .. nDirs + fileCount - 1 are the files, grouped by folder in folder order.
//  - Name ids: every distinct file or folder name, in the order the builder first met it.
//  - The "X[start[k] .. start[k + 1])" pairs below are CSR-style lists: `start` has one entry per
//    key plus a final end, and the entries for key k are the slice between consecutive starts.

/**
 * What builder().finish() returns: only typed arrays, strings and numbers, so it is
 * structured-cloneable.
 */
export interface Built {
  /**
   * v: the FORMAT (format.ts) it was built with; an index of another format is rebuilt
   */
  v: number;
  /**
   * dirs: every folder path, '\n'-joined, in folder id order. The root is '' and the others start
   * with "/" ('/game', '/game/assets'). Sorted by folderSortKey(), so subtrees are contiguous.
   */
  dirs: string;
  /**
   * names: every distinct file and folder name, each followed by '\n'. Name n is
   * names[nameOff[n] .. nameOff[n + 1] - 1), the - 1 dropping its '\n'.
   */
  names: string;
  /** nameOff: name id -> where it starts in `names`, plus a final entry: the length of `names` */
  nameOff: Uint32Array;
  /** nDirs: the number of folders; items below it are folders, items from it on are files */
  nDirs: number;
  /**
   * dirEnd: folder d -> one past the last folder in its subtree, so the subtree is folders d ..
   * dirEnd[d] - 1
   */
  dirEnd: Uint32Array;
  /**
   * fileStart: folder d -> its first file, counted from the first file, plus a final entry (the
   * file count). The files directly in folder d are items nDirs + fileStart[d] ..
   * nDirs + fileStart[d + 1] - 1, and the files of its whole subtree are
   * nDirs + fileStart[d] .. nDirs + fileStart[dirEnd[d]] - 1.
   */
  fileStart: Uint32Array;
  /** itemParent: item -> the folder id it is in (0 for the root itself) */
  itemParent: Uint32Array;
  /** itemName: item -> its name id; 0xffffffff for the root, which has no name */
  itemName: Uint32Array;
}

/** A Built index made queryable by open(): the folder paths split into an array. */
export interface Index extends Omit<Built, "dirs"> {
  /** dirs: the folder paths by folder id ('' for the root, then '/game', ...) */
  dirs: string[];
}

/** What a search returns: the matching paths, up to its limit. */
export interface QueryResult {
  /** How many items matched, which can be more than `paths` holds. */
  total: number;
  /** The matching paths relative to the patch, without a leading "/" (folders end with "/"). */
  paths: string[];
  /** How long the query took, in milliseconds. */
  durationMs: number;
  /** Set when the regular expression doesn't compile, or the index failed to load. */
  error?: string;
}

/** What pathQuery() returns: the matching file paths, in tree order. */
export interface PathQueryResult extends QueryResult {
  /** True when `total` stopped counting at the limit (regular expressions only). */
  capped: boolean;
}

/** IndexedDB key `m`: patch -> what is known about its stored index (key `d:<patch>`). */
export type IndexMeta = Record<
  string,
  {
    /** v: the FORMAT the stored index was built with */
    v: number;
    /** etag: the ETag (or else Last-Modified) of the files.exported.txt it was built from */
    etag: string;
    /** checked: when that ETag was last compared with the server's, in epoch ms */
    checked: number;
    /** used: when the index was last loaded, in epoch ms; the least recently used are dropped */
    used: number;
  }
>;
