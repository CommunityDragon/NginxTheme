// The search service, on this site under /inside/.
import { askService } from "../../../lib/service";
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
  return askService<FoundPage>(`/inside/search?${params}`, signal);
}

/** the patches that can be searched, by name ("lol-latest") */
export const packs = (signal: AbortSignal) =>
  askService<Record<string, Pack>>("/inside/patches", signal);
