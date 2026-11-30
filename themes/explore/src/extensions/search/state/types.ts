import type { Hit } from "../../../lib/search/search-index";

export interface SearchOpts {
  /** patch folder, e.g. "lol/latest", "lol/pbe", "val/latest" */
  patch: string;
  /** current folder inside the patch, e.g. "game/assets/characters/" ("" = patch root) */
  prefix: string;
  /** translate a key; "" (or the key) when missing, English is used then. Default: CD.dictionary */
  t: (k: string) => string;
  /** text to open with. Default: on the 404 page, the missing name */
  q?: string;
  /** UI language: numbers and plural forms. Default: CD.lang */
  lang?: string;
  /** what opened it: a keyboard user gets focus back there on close */
  from?: Element | null;
  /** opened from the keyboard (a shortcut, or Enter/Space on a button) */
  kb?: boolean;
}

/** results as shown: in rank order, but while the index is still growing only a few new rows a
 *  time take a place above rows already on screen (the rest join with the next update) */
export interface Res {
  items: Hit[];
  total: number;
  /** final: index complete and the ranking settled (no more reordering) */
  fin: boolean;
  /** the total is exact (counting finished) */
  cnt: boolean;
  q: string;
  sc: string;
  /** the folder scope was found in the list */
  found: boolean;
  /** the folder scope is not in the part of the list downloaded so far: no results yet */
  wait?: boolean;
  /** bumped when a new order replaced most of the rows on screen (one soft fade, no sliding) */
  re?: number;
}

/** a text with the ranges to highlight: text[a, b) shown, `r` = [start, end, ...] in text coordinates */
export interface Span {
  text: string;
  a: number;
  b: number;
  r: number[];
}

/** one option of the list: a result, or a recent search / opened file when the field is empty */
export interface Row {
  key: string;
  /** the file or folder itself (copy link, new tab) */
  url: string;
  /** where Enter / a tap goes */
  view: string;
  /** a folder (else a file); recent searches carry the clock instead */
  icon: "dir" | "file" | "clock";
  name: string | Span;
  /** the folder path (cut in the middle when it is long); a plain string is shown as is */
  sub: string | Span | null;
  /** a recent search: choosing it puts this in the field */
  q?: string;
}
