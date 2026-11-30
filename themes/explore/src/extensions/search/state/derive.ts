// What the palette shows, worked out from its state. Pure: no hooks, no DOM.
import type { LoadStatus } from "../../../workers/search/protocol";
import { decodeSafely, urlOf, viewUrl } from "./paths";
import type { Recent } from "./recent";
import type { Translate, TranslatePlural } from "./strings";
import type { Row, ShownResults } from "./types";

/** the rows: results, or recents when the box is empty (recentSearchCount of them are searches,
 *  the rest files) */
export function buildRows(
  patch: string,
  empty: boolean,
  recent: Recent,
  results: ShownResults | null,
) {
  const rows: Row[] = [];
  if (empty) {
    for (const query of recent.q)
      rows.push({
        key: `q${query}`,
        url: "",
        view: "",
        icon: "clock",
        name: query,
        folder: null,
        query,
      });
    const recentSearchCount = rows.length;
    for (const url of recent.f) {
      const isFolder = url.endsWith("/");
      const path = decodeSafely(isFolder ? url.slice(1, -1) : url.slice(1));
      const slash = path.lastIndexOf("/");
      let folder = path.slice(0, Math.max(slash, 0));
      if (folder.startsWith(`${patch}/`)) folder = folder.slice(patch.length + 1);
      rows.push({
        key: `f${url}`,
        url,
        view: viewUrl(url),
        icon: isFolder ? "dir" : "file",
        name: path.slice(slash + 1),
        folder: { text: folder, start: 0, end: folder.length, ranges: [] },
      });
    }
    return { rows, recentSearchCount };
  }
  if (results)
    for (const hit of results.items) {
      const end = hit.isFolder ? hit.path.length - 1 : hit.path.length;
      const url = urlOf(patch, hit.path);
      rows.push({
        // by file: a row that changes place keeps its element, so it can slide there
        key: `r${url}`,
        url,
        view: viewUrl(url),
        icon: hit.isFolder ? "dir" : "file",
        name: { text: hit.path, start: hit.nameStart, end, ranges: hit.highlights },
        folder: hit.nameStart
          ? { text: hit.path, start: 0, end: hit.nameStart - 1, ranges: hit.highlights }
          : patch,
      });
    }
  return { rows, recentSearchCount: 0 };
}

/** the message key for a load error ("" when there is none) */
export const errorKeyOf = (loadStatus: LoadStatus | null) =>
  loadStatus?.phase !== "error"
    ? ""
    : loadStatus.error === "offline"
      ? "palette.errOffline"
      : loadStatus.error === "missing"
        ? "palette.errMissing"
        : "palette.errFailed";

/** what fills the result area: an error, the list, or a notice (dl: downloading, prep: reading
 *  the saved list); null = nothing yet */
export type Body = "error" | "list" | "wait" | "none" | "dl" | "hint" | "prep" | null;

/** what bodyOf() and status() decide from */
export interface Facts {
  /** the load error's message key ("" = none) */
  errorKey: string;
  /** rows shown */
  rowCount: number;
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
  /** reading the saved list, or not started */
  loading: boolean;
  /** ... and it takes a while */
  slow: boolean;
  /** the results shown */
  results: ShownResults | null;
}

/** what fills the result area, first match wins */
export function bodyOf(facts: Facts): Body {
  const { results } = facts;
  if (facts.errorKey) return "error";
  if (facts.rowCount) return "list";
  // this folder's part of the list is still on its way: results wait for it, not a fallback
  if (facts.now && results?.wait) return "wait";
  // (also while the list downloads, once the folder searched is complete in it)
  if (facts.none && !facts.nextShorterForm && (facts.ready || facts.downloading)) return "none";
  // with a query in a folder, what matters is when that folder's results come
  if (facts.downloading) return "dl";
  // reading the saved list (or not started yet): nothing to say unless it takes a while
  if (facts.empty && facts.ready) return "hint";
  if (!facts.empty && facts.loading && facts.slow) return "prep";
  return null;
}

/** the footer count (`countText`) and the screen reader line (`announcement`) */
export function status(
  facts: Facts & { near: boolean; searchedText: string; query: string; copied: string },
  translate: Translate,
  tn: TranslatePlural,
) {
  const { results, rowCount } = facts;
  let countText = "";
  let announcement = "";
  if (facts.errorKey) announcement = translate(facts.errorKey);
  // results final before the list is (a folder already complete in it) count like any others
  else if (facts.downloading && !(facts.now && results?.isFinal)) {
    if (!facts.empty && rowCount) countText = translate("palette.partial");
    else if (rowCount) countText = translate("palette.dl");
    announcement = translate("palette.dl");
  } else if ((facts.ready || facts.downloading) && facts.now && results) {
    // no match: the body says so, the footer stays quiet (and a shorter form is tried first)
    if (facts.none)
      announcement = facts.nextShorterForm
        ? ""
        : translate("palette.empty", { q: facts.query.trim() });
    else {
      countText = results.isExact
        ? tn("palette.nResults", results.total)
        : results.total
          ? tn("palette.nMore", results.total)
          : "";
      if (results.isExact)
        announcement = facts.near
          ? translate("palette.near", { q: facts.searchedText })
          : countText;
    }
  }
  if (facts.copied) announcement = translate("palette.copied");
  return { countText, announcement };
}
