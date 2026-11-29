// Shapes shared by the engine's modules, the worker protocol and the palette.

export type U32 = Uint32Array<ArrayBuffer>;
export type U8 = Uint8Array<ArrayBuffer>;
export type U16 = Uint16Array<ArrayBuffer>;

/** index layout: 2^bs files per block, tri = hashed trigram bits (log2), 2^ps blocks per piece */
export interface Params {
  bs: number;
  tri: number;
  ps: number;
}

export interface Hit {
  p: string;
  n: number;
  d: 0 | 1;
  h: number[];
}
/** total/dirs count every match; done: the index was complete when the query ran;
 *  partial: scan not finished yet; settled: items are final, total is still being counted */
export interface Result {
  items: Hit[];
  total: number;
  dirs: number;
  done: boolean;
  partial?: boolean;
  settled?: boolean;
}
/** snapshot of a running search; now: worth showing immediately (top-K just became final) */
export interface Snap {
  (): Result;
  now?: boolean;
}

export interface Term {
  s: string; // full term text
  head: string; // slash terms: text up to and including the last "/"
  tail: string; // slash terms: text after the last "/"
  rank: boolean; // counts towards ranking (glob parts don't)
  g: number[]; // signature bits that must all be set
  st: number[]; // bits for "a name starts with it" (start-of-name grams)
  sm: number[]; // bits for "a name is it, or starts with it plus a dot"
  wd: number[] | null; // bits for "it starts a word" (separator + first char), any one; null = always
  nm: boolean; // can match inside a file name at all
}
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
export interface Glob {
  parts: string[];
  a0: boolean;
  a1: boolean;
}
