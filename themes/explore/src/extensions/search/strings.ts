import { useMemo } from "preact/hooks";
import type { SearchOpts } from "./types.ts";

// English, inline: the build keeps palette.* out of the shared English dictionary (other languages
// get them from the lazy dictionary, through o.t). Same text as the "palette" block of en.json
// (search.in, which the scope row borrows, normally comes from the shared one).
export const EN: Record<string, string> = {
  "palette.label": "Search files",
  "palette.placeholder": "Search files and folders",
  "palette.folder": "This folder",
  "palette.patch": "Whole patch",
  "palette.noFolder":
    "This folder isn't in the file list, so the whole patch is searched instead.",
  "palette.prep": "Preparing search…",
  "palette.dl": "Downloading the file list…",
  "palette.dlPct": "Downloading the file list… {pct}",
  "palette.dlHint":
    "Only needed once per patch. The list is then kept on this device.",
  "palette.dlFolder":
    "Results from this folder show up as soon as its part of the list arrives.",
  "palette.near": "No exact match, showing results for “{q}”",
  "palette.nearAlso": "Also showing results for “{q}”",
  "palette.folderHint":
    "Only this folder was searched. The file may be elsewhere in the patch.",
  "search.in": "Search in {scope}",
  "palette.partial": "Showing files indexed so far",
  "palette.nResults.one": "{n} result",
  "palette.nResults.other": "{n} results",
  "palette.nMore.one": "{n}+ results",
  "palette.nMore.other": "{n}+ results",
  "palette.empty": "No files match “{q}”.",
  "palette.emptyHint":
    "Try part of a name, a path like champions/ahri, or a glob like *.ogg",
  "palette.recent": "Recent searches",
  "palette.opened": "Recently opened",
  "palette.clear": "Clear",
  "palette.more": "Show more",
  "palette.copy": "Copy link",
  "palette.copied": "Link copied",
  "palette.cancel": "Cancel",
  "palette.retry": "Retry",
  "palette.errOffline":
    "You are offline. Search needs to download the file list once.",
  "palette.errMissing": "This patch has no file list to search.",
  "palette.errFailed": "Could not load the file list.",
  "palette.kMove": "move",
  "palette.kOpen": "open",
  "palette.kCopy": "copy link",
  "palette.kScope": "folder or patch",
  "palette.kClose": "close",
  "palette.kTab": "Tab",
  "palette.kEsc": "Esc",
};

export type Tr = (k: string, v?: Record<string, string | number>) => string;
export type Tn = (k: string, n: number) => string;

/** the palette's text helpers for the opts' language: tr (a key, {x} filled in), tn (a plural key,
 *  {n} formatted) and pf (percent formatter) */
export function useText(o: SearchOpts) {
  const lang =
    o.lang || window.CD?.lang || document.documentElement.lang || "en";
  const [nf, pf, pr] = useMemo(() => {
    try {
      return [
        new Intl.NumberFormat(lang),
        new Intl.NumberFormat(lang, { style: "percent" }),
        new Intl.PluralRules(lang),
      ];
    } catch {
      return [
        new Intl.NumberFormat(),
        new Intl.NumberFormat(undefined, { style: "percent" }),
        new Intl.PluralRules(),
      ];
    }
  }, [lang]);
  const tr: Tr = (k, v) => {
    let s = o.t(k);
    if (!s || s === k) s = EN[k] ?? k;
    return v ? s.replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? "")) : s;
  };
  /** plural: k.one / k.few / … / k.other by the UI language's rules, {n} formatted in it */
  const tn: Tn = (k, n) => {
    const s =
      o.t(`${k}.${pr.select(n)}`) ||
      o.t(`${k}.other`) ||
      EN[`${k}.${n === 1 ? "one" : "other"}`];
    return s.replace("{n}", nf.format(n));
  };
  return { tr, tn, pf };
}
