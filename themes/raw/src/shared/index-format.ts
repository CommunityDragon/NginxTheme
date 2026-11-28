// The search index, as src/search-index/ builds it, the worker stores it in IndexedDB and queries it.
// Type-only: nothing here is emitted.
//
// IndexedDB: database `raw-search` version 1, one object store `s`. Key `m` holds the Meta of
// every stored patch, `d:<patch>` that patch's Built index.

/** What builder().finish() returns: typed arrays and strings, so it is structured-cloneable. */
export interface Built {
  /** FORMAT in search-index/format.ts; a stored index of another format is rebuilt */
  v: number
  /** every folder path ('' for the patch root, then '/a', '/a/b'), sorted as dirKey() sorts, joined by '\n' */
  dirs: string
  /** every unique name, each ended by '\n'; name n is names[nameOff[n] .. nameOff[n + 1] - 1) */
  names: string
  nameOff: Uint32Array
  /** every token (alnum run of a name), each ended by '\n'; token t is dict[tokOff[t] .. tokOff[t + 1] - 1) */
  dict: string
  tokOff: Uint32Array
  /** token t -> the names containing it: post[postStart[t] .. postStart[t + 1]) */
  postStart: Uint32Array
  post: Uint32Array
  /** items 0 .. nDirs - 1 are the folders, the files come after them */
  nDirs: number
  /** folder d's subtree is the folders d .. dirEnd[d] - 1 */
  dirEnd: Uint32Array
  /** the files directly in folder d are items nDirs + fileStart[d] .. nDirs + fileStart[d + 1] - 1 */
  fileStart: Uint32Array
  itemParent: Uint32Array
  /** item -> name id; 0xffffffff for the root */
  itemName: Uint32Array
  /** name n -> the items called that: nameItems[nameStart[n] .. nameStart[n + 1]) */
  nameStart: Uint32Array
  nameItems: Uint32Array
}

/** A Built index made queryable by open(). */
export interface Index extends Omit<Built, 'dirs'> {
  dirs: string[]
  /** per name: the query generation (gen) that last counted it */
  stamp: Uint32Array
  gen: number
}

/** query(): the matching paths, best first, up to its limit. */
export interface QueryResult {
  total: number
  res: string[]
  ms: number
  /** the regular expression doesn't compile, or the index failed to load */
  err?: string
}

/** pathQuery(): the matching paths in tree order; with capped, total stopped counting at the limit. */
export interface PathQueryResult extends QueryResult {
  capped: boolean
}

/** IndexedDB key `m`: patch -> its stored index */
export type Meta = Record<string, { v: number; etag: string; checked: number; used: number }>
