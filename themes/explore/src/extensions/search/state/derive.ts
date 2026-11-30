// What the palette shows, worked out from its state. Pure: no hooks, no DOM.
import type { LoadStatus } from "../../../workers/search/protocol";
import { decodeSafely, urlOf, viewUrl } from "./paths";
import type { Recent } from "./recent";
import type { Translate, TranslatePlural } from "./strings";
import type { Row, ShownResults } from "./types";

/** the rows: results, or recents when the box is empty (nRecentQ of them are searches, the rest
 *  files) */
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
        sub: null,
        q: query,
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
        sub: { text: folder, a: 0, b: folder.length, r: [] },
      });
    }
    return { rows, nRecentQ: recentSearchCount };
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
        name: { text: hit.path, a: hit.nameStart, b: end, r: hit.highlights },
        sub: hit.nameStart
          ? { text: hit.path, a: 0, b: hit.nameStart - 1, r: hit.highlights }
          : patch,
      });
    }
  return { rows, nRecentQ: 0 };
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
  errK: string;
  /** rows shown */
  n: number;
  empty: boolean;
  /** the results answer what is in the field (or the shorter form searched for it) */
  now: boolean;
  /** no match, final */
  none: boolean;
  /** a shorter form of a missing name is tried next */
  nextAlt: string;
  /** the whole list is loaded */
  ready: boolean;
  /** the list is downloading */
  dl: boolean;
  /** reading the saved list, or not started */
  loading: boolean;
  /** ... and it takes a while */
  slow: boolean;
  /** the results shown */
  res: ShownResults | null;
}

/** what fills the result area, first match wins */
export function bodyOf(facts: Facts): Body {
  const { res: results } = facts;
  if (facts.errK) return "error";
  if (facts.n) return "list";
  // this folder's part of the list is still on its way: results wait for it, not a fallback
  if (facts.now && results?.wait) return "wait";
  // (also while the list downloads, once the folder searched is complete in it)
  if (facts.none && !facts.nextAlt && (facts.ready || facts.dl)) return "none";
  // with a query in a folder, what matters is when that folder's results come
  if (facts.dl) return "dl";
  // reading the saved list (or not started yet): nothing to say unless it takes a while
  if (facts.empty && facts.ready) return "hint";
  if (!facts.empty && facts.loading && facts.slow) return "prep";
  return null;
}

/** the footer count (`stat`) and the screen reader line (`live`) */
export function status(
  facts: Facts & { near: boolean; eq: string; q: string; copied: string },
  tr: Translate,
  tn: TranslatePlural,
) {
  const { res: results, n: rowCount } = facts;
  let countText = "";
  let announcement = "";
  if (facts.errK) announcement = tr(facts.errK);
  // results final before the list is (a folder already complete in it) count like any others
  else if (facts.dl && !(facts.now && results?.fin)) {
    if (!facts.empty && rowCount) countText = tr("palette.partial");
    else if (rowCount) countText = tr("palette.dl");
    announcement = tr("palette.dl");
  } else if ((facts.ready || facts.dl) && facts.now && results) {
    // no match: the body says so, the footer stays quiet (and a shorter form is tried first)
    if (facts.none) announcement = facts.nextAlt ? "" : tr("palette.empty", { q: facts.q.trim() });
    else {
      countText = results.cnt
        ? tn("palette.nResults", results.total)
        : results.total
          ? tn("palette.nMore", results.total)
          : "";
      if (results.cnt) announcement = facts.near ? tr("palette.near", { q: facts.eq }) : countText;
    }
  }
  if (facts.copied) announcement = tr("palette.copied");
  return { stat: countText, live: announcement };
}
