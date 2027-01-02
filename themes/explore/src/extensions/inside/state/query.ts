// What is searched for, and its address (?view=inside&q=…&in=…&case=1).
import { addressWords } from "../../../lib/page-address.ts";

/** one search */
export interface Query {
  /** the text looked for */
  text: string;
  /** words the file's path must have */
  path: string;
  /** upper and lower case differ */
  isExact: boolean;
}

/** the search service needs three letters; a Chinese character counts as three (its UTF-8 bytes) */
const SHORTEST_BYTES = 3;

/** the search the page's address names */
export function queryInAddress(): Query {
  const params = addressWords();
  return {
    text: params.get("q") || "",
    path: params.get("in") || "",
    isExact: params.get("case") === "1",
  };
}

/** the address of a search on this page's folder, without the site: "?view=inside&q=ahri" */
export function addressOf({ text, path, isExact }: Query) {
  const params = new URLSearchParams({ view: "inside" });
  if (text.trim()) {
    params.set("q", text.trim());
  }
  if (path.trim()) {
    params.set("in", path.trim());
  }
  if (isExact) {
    params.set("case", "1");
  }
  return `?${params}`;
}

/** too short to search for */
export const isTooShort = (text: string) =>
  new TextEncoder().encode(text.trim()).length < SHORTEST_BYTES;
