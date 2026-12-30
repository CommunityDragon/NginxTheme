// What the palette shows, worked out from its state. Pure: no hooks, no DOM.
import type { Hit } from "../../../lib/search/types";
import type { LoadStatus } from "../../../workers/search/protocol";
import { decodeSafely } from "./decode";
import { urlOf, viewUrl } from "./paths";
import type { Recent } from "./recent";
import type { Translate, TranslatePlural } from "./strings";
import type { Row, ShownResults } from "./types";

/** what the rows are built from */
export interface Shown {
  /** the field is empty: the rows are the recents */
  empty: boolean;
  recent: Recent;
  /** champions, items and so on found by name */
  things: Row[];
  results: ShownResults | null;
}

/** the rows: things and results, or recents when the box is empty (recentSearchCount of them are
 *  searches, the rest files) */
export function buildRows(patch: string, { empty, recent, things, results }: Shown) {
  if (empty) {
    const searches = recent.q.map((query) => recentSearchRow(query));
    const files = recent.f.map((url) => recentFileRow(patch, url));
    return { rows: [...searches, ...files], recentSearchCount: searches.length };
  }
  const files = results ? results.items.map((hit) => resultRow(patch, hit)) : [];
  return { rows: [...things, ...files], recentSearchCount: 0 };
}

/** a recent search: choosing it puts it back in the field */
function recentSearchRow(query: string): Row {
  return { key: `q${query}`, url: "", view: "", icon: "clock", name: query, folder: null, query };
}

/** a recently opened file or folder, with its folder inside the patch */
function recentFileRow(patch: string, url: string): Row {
  const isFolder = url.endsWith("/");
  const path = decodeSafely(isFolder ? url.slice(1, -1) : url.slice(1));
  const slash = path.lastIndexOf("/");
  const folder = insidePatch(path.slice(0, Math.max(slash, 0)), patch);
  return {
    key: `f${url}`,
    url,
    view: viewUrl(url),
    icon: isFolder ? "dir" : "file",
    name: path.slice(slash + 1),
    folder: { text: folder, start: 0, end: folder.length, ranges: [] },
  };
}

/** the folder without the patch's own folders in front */
function insidePatch(folder: string, patch: string) {
  return folder.startsWith(`${patch}/`) ? folder.slice(patch.length + 1) : folder;
}

/** a result, its name and folder highlighted (at the patch root, the folder shown is the patch) */
function resultRow(patch: string, hit: Hit): Row {
  const end = hit.isFolder ? hit.path.length - 1 : hit.path.length;
  const url = urlOf(patch, hit.path);
  return {
    // by file: a row that changes place keeps its element, so it can slide there
    key: `r${url}`,
    url,
    view: viewUrl(url),
    icon: hit.isFolder ? "dir" : "file",
    name: { text: hit.path, start: hit.nameStart, end, ranges: hit.highlights },
    folder: hit.nameStart
      ? { text: hit.path, start: 0, end: hit.nameStart - 1, ranges: hit.highlights }
      : patch,
  };
}

/** the message key for a load error, of the list of files or of what an id belongs to ("" when there is none) */
function errorKeyOf(loadStatus: LoadStatus | null, hasIdFailed: boolean) {
  const hasListFailed = loadStatus?.phase === "error";
  if (!hasListFailed && !hasIdFailed) {
    return "";
  }
  if (!hasListFailed) {
    return "palette.errFailed";
  }
  if (loadStatus.error === "offline") {
    return "palette.errOffline";
  }
  if (loadStatus.error === "missing") {
    return "palette.errMissing";
  }
  return "palette.errFailed";
}

/** the path of the file the user chose, `chosen` in the list of files ("" for the first row, which
 *  is only the default, and for the recents) */
export function chosenPathOf(results: ShownResults | null, chosen: number, empty: boolean) {
  if (empty || results === null || chosen <= 0) {
    return "";
  }
  return results.items[chosen]?.path ?? "";
}

/** reading the saved list, or not started */
export function isLoading(loadStatus: LoadStatus | null) {
  return loadStatus === null || loadStatus.phase === "idb";
}

/** what the palette's facts are worked out from */
export interface FactsInput {
  loadStatus: LoadStatus | null;
  results: ShownResults | null;
  /** the field's text */
  query: string;
  /** what was searched: the field's text, or a shorter form of the 404 page's missing name */
  searchedText: string;
  /** the shorter form of the missing name tried after the one searched ("" for none) */
  shorterFormAfter: string;
  empty: boolean;
  rowCount: number;
  /** how many of the rows are champions, items and so on, not files */
  thingCount: number;
  /** loading takes a while */
  slow: boolean;
  /** what the id in the field belongs to is still looked up */
  isFindingId: boolean;
  /** ... and could not be */
  hasIdFailed: boolean;
  /** more results may still be asked for */
  canAskMore: boolean;
}

/** what the palette shows from: the facts bodyOf() and status() decide from, and the rest */
export interface PaletteFacts extends Facts {
  /** the results are for a shorter form of the text, not the text itself */
  near: boolean;
  /** more results can be asked for */
  canShowMore: boolean;
  /** the download's progress, 0..1 (-1: unknown, or not downloading) */
  progress: number;
  /** the load error can be retried */
  canRetry: boolean;
}

/** the palette's facts, from its state and the worker's answer */
export function paletteFacts(input: FactsInput): PaletteFacts {
  const { loadStatus, results, empty } = input;
  const phase = loadStatus?.phase;
  const downloading = phase === "net";

  // these results answer what is in the field (or the shorter form searched for it)
  const now = !empty && results?.query === input.searchedText;
  const hasItems = results !== null && results.items.length > 0;
  const isFound = hasItems || input.thingCount > 0;
  const none = now && results?.isFinal === true && !isFound && !input.isFindingId;

  return {
    errorKey: errorKeyOf(loadStatus, input.hasIdFailed && !isFound),
    rowCount: input.rowCount,
    thingCount: input.thingCount,
    empty,
    now,
    none,
    // 404: nothing for the missing name yet, a shorter form of it is next
    nextShorterForm: none ? input.shorterFormAfter : "",
    ready: phase === "ready",
    downloading,
    loading: isLoading(loadStatus) || input.isFindingId,
    slow: input.slow,
    results,
    near: input.searchedText !== input.query && now && hasItems,
    canShowMore: canShowMoreOf(input),
    progress: downloading ? progressOf(loadStatus) : -1,
    canRetry: loadStatus?.error !== "missing",
  };
}

/** the final results count more matches than they show, and more may be asked for */
function canShowMoreOf({ empty, results, canAskMore }: FactsInput) {
  if (empty || results === null) {
    return false;
  }
  return results.isFinal && results.total > results.items.length && canAskMore;
}

/** the download's progress (-1 when the size is unknown) */
function progressOf(loadStatus: LoadStatus | null) {
  const isKnown = loadStatus !== null && loadStatus.progress >= 0;
  return isKnown ? loadStatus.progress : -1;
}

/** what fills the result area: an error, the list, or a notice (dl: downloading, prep: reading
 *  the saved list); null = nothing yet */
export type Body = "error" | "list" | "wait" | "none" | "dl" | "hint" | "prep" | null;

/** what bodyOf() and status() decide from */
export interface Facts {
  /** the load error's message key ("" = none) */
  errorKey: string;
  /** rows shown */
  rowCount: number;
  /** ... and how many of them are not files */
  thingCount: number;
  empty: boolean;
  /** the results answer what is in the field (or the shorter form searched for it) */
  now: boolean;
  /** no match, final */
  none: boolean;
  /** a shorter form of a missing name is tried next */
  nextShorterForm: string;
  /** the whole list is loaded */
  ready: boolean;
  /** the list is downloading */
  downloading: boolean;
  /** reading the saved list, or not started, or looking up an id */
  loading: boolean;
  /** ... and it takes a while */
  slow: boolean;
  /** the results shown */
  results: ShownResults | null;
}

/** what fills the result area, first match wins */
export function bodyOf(facts: Facts): Body {
  const { results } = facts;
  if (facts.errorKey) {
    return "error";
  }
  if (facts.rowCount) {
    return "list";
  }

  // this folder's part of the list is still on its way: results wait for it, not a fallback
  if (facts.now && results?.wait) {
    return "wait";
  }
  // (also while the list downloads, once the folder searched is complete in it)
  if (facts.none && !facts.nextShorterForm && (facts.ready || facts.downloading)) {
    return "none";
  }
  // with a query in a folder, what matters is when that folder's results come
  if (facts.downloading) {
    return "dl";
  }

  // reading the saved list (or not started yet): nothing to say unless it takes a while
  if (facts.empty && facts.ready) {
    return "hint";
  }
  if (!facts.empty && facts.loading && facts.slow) {
    return "prep";
  }
  return null;
}

/** what status() decides from */
export interface StatusFacts extends Facts {
  /** the results are for a shorter form of the text, not the text itself */
  near: boolean;
  /** what was searched */
  searchedText: string;
  /** the field's text */
  query: string;
  /** the url of the row whose link was just copied ("" for none) */
  copied: string;
}

/** the footer count and the screen reader line */
interface Status {
  countText: string;
  announcement: string;
}

/** the footer count (`countText`) and the screen reader line (`announcement`); a copy is
 *  announced over anything else */
export function status(facts: StatusFacts, translate: Translate, tn: TranslatePlural): Status {
  const line = statusBeforeCopy(facts, translate, tn);
  if (facts.copied) {
    return { countText: line.countText, announcement: translate("palette.copied") };
  }
  return line;
}

/** the error; the download; or, for results that answer the field, no match or their count (read
 *  out when exact: a near match says what was searched instead) */
function statusBeforeCopy(facts: StatusFacts, translate: Translate, tn: TranslatePlural): Status {
  const { results } = facts;
  if (facts.errorKey) {
    return { countText: "", announcement: translate(facts.errorKey) };
  }

  // results final before the list is (a folder already complete in it) count like any others
  const isFinalAlready = facts.now && results?.isFinal;
  if (facts.downloading && !isFinalAlready) {
    return downloadStatus(facts, translate);
  }

  const isAnswered = (facts.ready || facts.downloading) && facts.now && results !== null;
  const isFindingId = facts.loading && facts.ready;
  if (!isAnswered || isFindingId) {
    return { countText: "", announcement: "" };
  }

  if (facts.none) {
    // no match: the body says so, the footer stays quiet (and a shorter form is tried first)
    const announcement = facts.nextShorterForm
      ? ""
      : translate("palette.empty", { q: facts.query.trim() });
    return { countText: "", announcement };
  }

  const countText = countOf(results, facts.thingCount, tn);
  if (!results.isExact) {
    return { countText, announcement: "" };
  }
  const announcement = facts.near
    ? translate("palette.near", { q: facts.searchedText })
    : countText;
  return { countText, announcement };
}

/** while the list downloads: the rows so far are partial results (or the recents), and the line
 *  says it downloads */
function downloadStatus({ empty, rowCount, thingCount }: Facts, translate: Translate): Status {
  const announcement = translate("palette.dl");
  if (rowCount === 0) {
    return { countText: "", announcement };
  }
  const hasFiles = !empty && rowCount > thingCount;
  return { countText: translate(hasFiles ? "palette.partial" : "palette.dl"), announcement };
}

/** the results counted with the things above them: exact, at least (still counting), or nothing yet */
function countOf(results: ShownResults, thingCount: number, tn: TranslatePlural) {
  const total = results.total + thingCount;
  if (results.isExact) {
    return tn("palette.nResults", total);
  }
  if (results.total) {
    return tn("palette.nMore", total);
  }
  return "";
}
