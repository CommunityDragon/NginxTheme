// What the palette shows, worked out from its state. Pure: no hooks, no DOM.
import type { LoadStatus } from "../../../workers/search/protocol";
import { dec, urlOf, viewUrl } from "./paths";
import type { Recent } from "./recent";
import type { Tn, Tr } from "./strings";
import type { Res, Row } from "./types";

/** the rows: results, or recents when the box is empty (nRecentQ of them are searches, the rest files) */
export function buildRows(patch: string, empty: boolean, recent: Recent, res: Res | null) {
  const rows: Row[] = [];
  if (empty) {
    for (const x of recent.q)
      rows.push({
        key: `q${x}`,
        url: "",
        view: "",
        icon: "clock",
        name: x,
        sub: null,
        q: x,
      });
    const nRecentQ = rows.length;
    for (const u of recent.f) {
      const dir = u.endsWith("/");
      const p = dec(dir ? u.slice(1, -1) : u.slice(1));
      const ix = p.lastIndexOf("/");
      let sub = p.slice(0, Math.max(ix, 0));
      if (sub.startsWith(`${patch}/`)) sub = sub.slice(patch.length + 1);
      rows.push({
        key: `f${u}`,
        url: u,
        view: viewUrl(u),
        icon: dir ? "dir" : "file",
        name: p.slice(ix + 1),
        sub: { text: sub, a: 0, b: sub.length, r: [] },
      });
    }
    return { rows, nRecentQ };
  }
  if (res)
    for (const x of res.items) {
      const end = x.isFolder ? x.path.length - 1 : x.path.length;
      const url = urlOf(patch, x.path);
      rows.push({
        // by file: a row that changes place keeps its element, so it can slide there
        key: `r${url}`,
        url,
        view: viewUrl(url),
        icon: x.isFolder ? "dir" : "file",
        name: { text: x.path, a: x.nameStart, b: end, r: x.highlights },
        sub: x.nameStart ? { text: x.path, a: 0, b: x.nameStart - 1, r: x.highlights } : patch,
      });
    }
  return { rows, nRecentQ: 0 };
}

/** the message key for a load error ("" when there is none) */
export const errKey = (st: LoadStatus | null) =>
  st?.phase !== "error"
    ? ""
    : st.error === "offline"
      ? "palette.errOffline"
      : st.error === "missing"
        ? "palette.errMissing"
        : "palette.errFailed";

export type Body = "error" | "list" | "wait" | "none" | "dl" | "hint" | "prep" | null;

export interface Facts {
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
  ready: boolean;
  dl: boolean;
  /** reading the saved list, or not started */
  loading: boolean;
  /** ... and it takes a while */
  slow: boolean;
  res: Res | null;
}

/** what fills the result area, first match wins */
export function bodyOf(f: Facts): Body {
  const { res } = f;
  if (f.errK) return "error";
  if (f.n) return "list";
  // this folder's part of the list is still on its way: results wait for it, not a fallback
  if (f.now && res?.wait) return "wait";
  // (also while the list downloads, once the folder searched is complete in it)
  if (f.none && !f.nextAlt && (f.ready || f.dl)) return "none";
  // with a query in a folder, what matters is when that folder's results come
  if (f.dl) return "dl";
  // reading the saved list (or not started yet): nothing to say unless it takes a while
  if (f.empty && f.ready) return "hint";
  if (!f.empty && f.loading && f.slow) return "prep";
  return null;
}

/** the footer count (`stat`) and the screen reader line (`live`) */
export function status(
  f: Facts & { near: boolean; eq: string; q: string; copied: string },
  tr: Tr,
  tn: Tn,
) {
  const { res, n } = f;
  let stat = "";
  let live = "";
  if (f.errK) live = tr(f.errK);
  // results final before the list is (a folder already complete in it) count like any others
  else if (f.dl && !(f.now && res?.fin)) {
    if (!f.empty && n) stat = tr("palette.partial");
    else if (n) stat = tr("palette.dl");
    live = tr("palette.dl");
  } else if ((f.ready || f.dl) && f.now && res) {
    // no match: the body says so, the footer stays quiet (and a shorter form is tried first)
    if (f.none) live = f.nextAlt ? "" : tr("palette.empty", { q: f.q.trim() });
    else {
      stat = res.cnt
        ? tn("palette.nResults", res.total)
        : res.total
          ? tn("palette.nMore", res.total)
          : "";
      if (res.cnt) live = f.near ? tr("palette.near", { q: f.eq }) : stat;
    }
  }
  if (f.copied) live = tr("palette.copied");
  return { stat, live };
}
