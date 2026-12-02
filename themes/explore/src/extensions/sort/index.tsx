// Sorting the listing in place: a click on a column head (nginx's ?C=N|S|M&O=A|D links) reorders
// the rows already on the page instead of loading the folder again, then writes the same query into
// the URL (replaceState) so a reload, Back or a shared link gets that order from nginx.
// nginx (fancyindex) order: folders first in both directions, names compared byte-wise (case
// sensitive), sizes and dates by their exact values. The listing shows rounded sizes and minutes,
// so a size or date sort reads the exact ones from /json/<folder>/ (fetched once, on the first
// hover, focus or click of a head). Exact ties are in nginx's (disk) order, which nothing exposes:
// they go by name here, and so do folders under a size sort (nginx sorts them by an inode size it
// never shows).
// Plain DOM: rows move as nodes (one fragment), or as vlist's arrays when that extension holds
// them. Turned off, the listing goes back to the order it had (state/sort-rows.ts captureOrder).
//
// The setup, in order:
// 1. the exact values' fetch, started by the first hover or focus on a head;
// 2. the list.sort trigger: a click on a head's link sorts in place (sortRows) instead of
//    following it.
import { defineExtension, LIST_ROWS } from "../../api";
import { readyRows } from "../../lib/rows";
import type manifest from "./manifest";
import { exactValues } from "./state/exact";
import { COLUMN_KEYS, captureOrder, sortRows } from "./state/sort-rows";

/** how long a size or date sort waits for the exact values before it sorts by the shown ones */
const EXACT_WAIT_MS = 1500;

/** sorts the listing in place on a click on its column heads */
export default defineExtension<typeof manifest>((ext) => {
  const { CD, signal } = ext;
  const list = document.getElementById("list");
  const head = list?.querySelector("thead");
  if (!list || !head) {
    return;
  }

  // exact sizes and dates by name, from the folder's JSON listing
  const loadExact = exactValues(signal);
  const warmUp = () => void loadExact();
  head.addEventListener("pointerover", warmUp, { once: true, signal });
  head.addEventListener("focusin", warmUp, { once: true, signal });

  // the order the listing had before the first sort, put back when this turns off
  let restore: (() => void) | undefined;
  signal.addEventListener("abort", () => restore?.(), { once: true });

  return {
    triggers: {
      "list.sort": async (element, e) => {
        // 1. the column head's link, from a plain click
        const link = element as HTMLAnchorElement;
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
          return;
        }
        const params = new URLSearchParams(link.search);
        const column = COLUMN_KEYS.indexOf(params.get("C") || "N");
        if (column < 0) {
          return;
        }
        e.preventDefault();
        const descending = params.get("O") === "D";

        // 2. a size or date sort waits (briefly) for the exact values; names need none
        const exact = column
          ? await Promise.race([
              loadExact(),
              new Promise<null>((resolve) => setTimeout(() => resolve(null), EXACT_WAIT_MS)),
            ])
          : null;

        // 3. a big listing's rows are the vlist extension's arrays
        const [virtualRows] = CD.isBigListing ? await ext.use(LIST_ROWS) : [];
        if (signal.aborted) {
          return;
        }
        const rows = await readyRows(ext);
        if (signal.aborted) {
          return;
        }
        restore ??= captureOrder(list, virtualRows, rows);
        sortRows(list, { column, descending }, exact, virtualRows);
      },
    },
  };
});
