// The types of the search index. search/index/ builds the index and queries it, and the worker
// (search/worker/) stores it in IndexedDB. Type-only: nothing here is emitted.
//
// IndexedDB: database `raw-search`, version 1, with one object store `s`. Key `m` holds the
// IndexMeta of every stored patch, and key `d:<patch>` holds that patch's Built index.
//
// The field names of Built and IndexMeta are the stored format, so they must not change (raise
// FORMAT in search/index/format.ts when their meaning does). Index and the query results are
// never stored.
//
// Numbering used throughout:
//  - Folder ids 0 .. nDirs - 1, in sorted path order; folder 0 is the patch root.
//  - Item ids: items 0 .. nDirs - 1 are the folders (item id = folder id), and items
//    nDirs .. nDirs + fileCount - 1 are the files, grouped by folder in folder order.
//  - Name ids: every distinct file or folder name, in the order the builder first met it.
//  - Token ids: every distinct token (a run of 0-9 and a-z inside a name), in the order met.
//  - The "X[start[k] .. start[k + 1])" pairs below are CSR-style lists: `start` has one entry per
//    key plus a final end, and the entries for key k are the slice between consecutive starts.

/**
 * What builder().finish() returns: only typed arrays, strings and numbers, so it is
 * structured-cloneable.
 */
export interface Built {
  /**
   * v: the FORMAT (search/index/format.ts) it was built with; an index of another format is rebuilt
   */
  v: number
  /**
   * dirs: every folder path, '\n'-joined, in folder id order. The root is '' and the others start
   * with "/" ('/game', '/game/assets'). Sorted by folderSortKey(), so subtrees are contiguous.
   */
  dirs: string
  /**
   * names: every distinct file and folder name, each followed by '\n'. Name n is
   * names[nameOff[n] .. nameOff[n + 1] - 1), the - 1 dropping its '\n'.
   */
  names: string
  /** nameOff: name id -> where it starts in `names`, plus a final entry: the length of `names` */
  nameOff: Uint32Array
  /**
   * dict: the token dictionary, every distinct token each followed by '\n'. Token t is
   * dict[tokOff[t] .. tokOff[t + 1] - 1).
   */
  dict: string
  /** tokOff: token id -> where it starts in `dict`, plus a final entry: the length of `dict` */
  tokOff: Uint32Array
  /**
   * postStart: the posting lists, token -> the names containing it. The names containing token t
   * are post[postStart[t] .. postStart[t + 1]), in increasing name id, each listed once.
   */
  postStart: Uint32Array
  /** post: the name ids of all posting lists, back to back (see postStart) */
  post: Uint32Array
  /** nDirs: the number of folders; items below it are folders, items from it on are files */
  nDirs: number
  /**
   * dirEnd: folder d -> one past the last folder in its subtree, so the subtree is folders d ..
   * dirEnd[d] - 1
   */
  dirEnd: Uint32Array
  /**
   * fileStart: folder d -> its first file, counted from the first file, plus a final entry (the
   * file count). The files directly in folder d are items nDirs + fileStart[d] ..
   * nDirs + fileStart[d + 1] - 1, and the files of its whole subtree are
   * nDirs + fileStart[d] .. nDirs + fileStart[dirEnd[d]] - 1.
   */
  fileStart: Uint32Array
  /** itemParent: item -> the folder id it is in (0 for the root itself) */
  itemParent: Uint32Array
  /** itemName: item -> its name id; 0xffffffff for the root, which has no name */
  itemName: Uint32Array
  /**
   * nameStart: name -> the items with that name. The items called name n are
   * nameItems[nameStart[n] .. nameStart[n + 1]): folders first, then files, each in id order.
   */
  nameStart: Uint32Array
  /** nameItems: the item ids of all those lists, back to back (see nameStart); has no root entry */
  nameItems: Uint32Array
}

/** A Built index made queryable by open(): the folder paths split, plus query scratch space. */
export interface Index extends Omit<Built, 'dirs'> {
  /** dirs: the folder paths by folder id ('' for the root, then '/game', ...) */
  dirs: string[]
  /**
   * stamp: name id -> the generation of the query that last handled it, so query() counts each
   * name once
   */
  stamp: Uint32Array
  /** The generation number of the latest query(); raised by one per query. */
  generation: number
}

/** What query() returns: the matching paths, best first, up to its limit. */
export interface QueryResult {
  /** How many items matched, which can be more than `paths` holds. */
  total: number
  /** The matching paths relative to the patch, without a leading "/" (folders end with "/"). */
  paths: string[]
  /** How long the query took, in milliseconds. */
  durationMs: number
  /** Set when the regular expression doesn't compile, or the index failed to load. */
  error?: string
}

/** What pathQuery() returns: the matching file paths, in tree order. */
export interface PathQueryResult extends QueryResult {
  /** True when `total` stopped counting at the limit (regular expressions only). */
  capped: boolean
}

/** IndexedDB key `m`: patch -> what is known about its stored index (key `d:<patch>`). */
export type IndexMeta = Record<
  string,
  {
    /** v: the FORMAT the stored index was built with */
    v: number
    /** etag: the ETag (or else Last-Modified) of the files.exported.txt it was built from */
    etag: string
    /** checked: when that ETag was last compared with the server's, in epoch ms */
    checked: number
    /** used: when the index was last loaded, in epoch ms; the least recently used are dropped */
    used: number
  }
>
