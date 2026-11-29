// Sorting the listing in place: a click on a column head (nginx's ?C=N|S|M&O=A|D links) reorders
// the rows already on the page instead of loading the folder again, then writes the same query into
// the URL (replaceState) so a reload, Back or a shared link gets that order from nginx.
// nginx (fancyindex) order: folders first in both directions, names compared byte-wise (case
// sensitive), sizes and dates by their exact values. The listing shows rounded sizes and minutes, so
// a size or date sort reads the exact ones from /json/<folder>/ (fetched once, on the first hover,
// focus or click of a head). Exact ties are in nginx's (disk) order, which nothing exposes: they go
// by name here, and so do folders under a size sort (nginx sorts them by an inode size it never shows).
// Plain DOM: rows move as nodes (one fragment), or as vlist's arrays when that extension holds them.
import { exactValues } from "./state/exact";
import { KEYS, sortRows } from "./state/sort-rows";

export default function mount() {
  const d = document;
  const list = d.getElementById("list");
  const head = list?.querySelector("thead");
  if (!list || !head) return;

  // exact sizes and dates by name, from the folder's JSON listing
  const json = exactValues();
  const warm = () => void json();
  head.addEventListener("pointerover", warm, { once: true });
  head.addEventListener("focusin", warm, { once: true });

  head.addEventListener("click", async (e) => {
    const a = (e.target as Element).closest?.<HTMLAnchorElement>("th a");
    if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const p = new URLSearchParams(a.search);
    const c = KEYS.indexOf(p.get("C") || "N");
    if (c < 0) return;
    e.preventDefault();
    const desc = p.get("O") === "D";
    // a size or date sort waits (briefly) for the exact values; names need none
    const ex = c
      ? await Promise.race([json(), new Promise<null>((r) => setTimeout(() => r(null), 1500))])
      : null;
    sortRows(list, c, desc, ex);
  });
}
