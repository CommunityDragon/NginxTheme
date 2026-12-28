// The search service: https://github.com/CommunityDragon/FileSearch, on this site under /inside/.
import type { Query } from "./query";

/** a place in a file, cut to the part around the match */
export interface Line {
  line: number;
  before: string;
  match: string;
  after: string;
  /** the JSON keys around it, outermost first */
  keys?: string[];
}

/** a file with the text in it */
export interface FoundFile {
  path: string;
  count: number;
  /** its first lines with the text */
  lines: Line[];
}

/** a page of files, in path order */
export interface FoundPage {
  patch: string;
  files: FoundFile[];
  /** where the next page starts; missing on the last one */
  next?: number;
}

/** a patch that can be searched */
export interface Pack {
  patch: string;
  built: string;
  files: number;
}

/** a search the service did not answer */
export class SearchError extends Error {
  declare status: number;
  constructor(status: number) {
    super(`search: ${status}`);
    this.status = status;
  }
}

/** how long to wait before the one more try after a server error (the service restarts in a second) */
const RETRY_AFTER_MS = 1500;
const SERVER_ERROR = 500;

/** the service's JSON answer; a server error gets one more try */
async function ask<T>(url: string, signal: AbortSignal): Promise<T> {
  let response = await fetch(url, { signal });
  if (response.status >= SERVER_ERROR) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
    response = await fetch(url, { signal });
  }
  if (!response.ok) {
    throw new SearchError(response.status);
  }
  return (await response.json()) as T;
}

/** the service's name for a patch: "lol/latest" is "lol-latest" */
export const packName = (patch: string) => patch.replace("/", "-");

/** a page of the files that have the text; `after` is the page before's `next` */
export function find(patch: string, query: Query, signal: AbortSignal, after = 0) {
  const params = new URLSearchParams({ patch: packName(patch), q: query.text.trim() });
  if (query.path.trim()) {
    params.set("path", query.path.trim());
  }
  if (query.isExact) {
    params.set("case", "1");
  }
  if (after) {
    params.set("after", String(after));
  }
  return ask<FoundPage>(`/inside/search?${params}`, signal);
}

/** the patches that can be searched, by name ("lol-latest") */
export const packs = (signal: AbortSignal) => ask<Record<string, Pack>>("/inside/patches", signal);
