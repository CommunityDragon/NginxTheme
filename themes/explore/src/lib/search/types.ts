// Shapes shared by the engine's modules, the worker protocol and the palette.

// Typed arrays over a plain ArrayBuffer (not a SharedArrayBuffer), as stored and transferred.
/** Uint32Array over an ArrayBuffer. */
export type U32Array = Uint32Array<ArrayBuffer>;
/** Uint8Array over an ArrayBuffer. */
export type U8Array = Uint8Array<ArrayBuffer>;
/** Uint16Array over an ArrayBuffer. */
export type U16Array = Uint16Array<ArrayBuffer>;

/** Index layout: 2^bs files per block, tri = hashed trigram bits (log2), 2^ps blocks per piece.
 *  Persisted with the index (Saved.meta.p): keep the keys. */
export interface Params {
  bs: number;
  tri: number;
  ps: number;
}

/** One result row. */
export interface Hit {
  path: string;
  nameStart: number;
  isFolder: 0 | 1;
  highlights: number[];
}

/** A query's answer. total/dirs count every match; done: the index was complete when the query
 *  ran; partial: scan not finished yet; settled: items are final, total is still being counted */
export interface Result {
  items: Hit[];
  total: number;
  dirs: number;
  done: boolean;
  partial?: boolean;
  settled?: boolean;
}

/** Snapshot of a running search; now: worth showing immediately (top-K just became final). */
export interface Snap {
  (): Result;
  now?: boolean;
}

/** One whitespace-separated part of a query, with its signature bits (see ./query-terms.ts). */
export interface Term {
  text: string; // full term text
  head: string; // slash terms: text up to and including the last "/"
  tail: string; // slash terms: text after the last "/"
  rank: boolean; // counts towards ranking (glob parts don't)
  gramColumns: number[]; // signature bits that must all be set
  startColumns: number[]; // bits for "a name starts with it" (start-of-name grams)
  stemColumns: number[]; // bits for "a name is it, or starts with it plus a dot"
  /** bits for "it starts a word" (separator + first char), any one; null = always */
  wordColumns: number[] | null;
  canMatchName: boolean; // can match inside a file name at all
}

/** An index in persistable form (see ./persist.ts). Stored in IndexedDB: keep the keys. */
export interface Saved {
  meta: {
    p: Params;
    n: number;
    nd: number;
    ns: number;
    sorted: boolean;
    lens: number[];
  };
  parts: (Uint8Array | Uint16Array | Uint32Array)[];
}

/** A term with "*": its literal parts, and whether it is anchored at the start / end. */
export interface Glob {
  parts: string[];
  anchoredStart: boolean;
  anchoredEnd: boolean;
}
