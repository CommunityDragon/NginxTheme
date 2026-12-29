// What the palette keeps between opens, in memory only (a reload starts afresh).
import type { ShownResults } from "./types";

/** what survives closing the palette (until reload): query, scope and results */
export const session = {
  query: "",
  /** the query is still being typed (core's stand-in field took it while the chunk loaded) */
  typing: false,
  scope: null as "dir" | "all" | null,
  results: null as ShownResults | null,
  /** runs once when the palette is gone and the page under it can scroll again */
  afterClose: null as (() => void) | null,
};
