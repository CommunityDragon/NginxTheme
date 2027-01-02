// The palette's shared types: what it is opened with, the results as shown and a row of the list.
import type { Hit } from "../../../lib/search/types";

/** what the palette is opened with (./mount.tsx fills in the defaults) */
export interface SearchOpts {
  /** patch folder, e.g. "lol/latest", "lol/pbe", "val/latest" */
  patch: string;
  /** current folder inside the patch, e.g. "game/assets/characters/" ("" = patch root) */
  prefix: string;
  /** translate a key; "" (or the key) when missing, English is used then. Default: CD.dictionary */
  t: (key: string) => string;
  /** text to open with. Default: on the 404 page, the missing name */
  query?: string;
  /** UI language: numbers and plural forms. Default: CD.lang */
  lang?: string;
  /** what opened it: a keyboard user gets focus back there on close */
  from?: Element | null;
  /** opens another page, and says whether that came up over this one */
  navigate: (url: string) => boolean;
  /** shows the page that finds a picture with this one; without it, the palette takes none */
  onPicture?: (picture: File) => void;
  /** opened from the keyboard (a shortcut, or Enter/Space on a button) */
  fromKeyboard?: boolean;
}

/** results as shown: in rank order, but while the index is still growing only a few new rows a
 *  time take a place above rows already on screen (the rest join with the next update) */
export interface ShownResults {
  /** the results, in the order shown */
  items: Hit[];
  /** matches counted so far */
  total: number;
  /** final: index complete and the ranking settled (no more reordering) */
  isFinal: boolean;
  /** the total is exact (counting finished) */
  isExact: boolean;
  /** the text searched */
  query: string;
  /** the folder searched ("" = the whole patch) */
  folder: string;
  /** the folder scope was found in the list */
  found: boolean;
  /** the folder scope is not in the part of the list downloaded so far: no results yet */
  wait?: boolean;
  /** bumped when a new order replaced most of the rows on screen (one soft fade, no sliding) */
  fadeCount?: number;
}

/** a text with the ranges to highlight: text[start, end) is shown */
export interface Span {
  text: string;
  /** where the shown part starts */
  start: number;
  /** where it ends (exclusive) */
  end: number;
  /** the highlighted ranges, [start, end, start, end, ...] in text coordinates */
  ranges: number[];
}

/** one option of the list: a page, a file or folder, or a recent search / opened file when the field is empty */
export interface Row {
  /** the list key: a kind letter, then the query or the URL */
  key: string;
  /** the file or folder itself (copy link, new tab) */
  url: string;
  /** where Enter / a tap goes */
  view: string;
  /** a folder (else a file); recent searches carry the clock instead, a page its own */
  icon: "dir" | "file" | "clock" | "page";
  /** the picture shown over the icon, when that is not the file itself */
  picture?: string;
  /** the picture's class, when it needs a colour or something behind it */
  look?: string;
  /** the file or folder name (highlights marked), or the recent search */
  name: string | Span;
  /** the folder path (cut in the middle when it is long); a plain string is shown as is */
  folder: string | Span | null;
  /** the name's language, when it is not the page's */
  lang?: string;
  /** a recent search: choosing it puts this in the field */
  query?: string;
  /** a page about a champion, an item and so on, not a file or folder */
  isPage?: boolean;
  /** one about what players of League collect */
  isCollected?: boolean;
}
