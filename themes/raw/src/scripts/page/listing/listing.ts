// The listing's card: the bar on top, the breadcrumbs in its heading, and the table fancyindex
// writes (#list), enhanced in place. page/page.ts calls initListing once, which sets the pieces up
// in this order:
//   1. the bar: Copy URL and the JSON link (toolbar.ts)
//   2. in page/listing/crumbs/: the breadcrumbs (crumbs.ts), which give the heading and a refit
//      function; on latest and pbe, the version pill (alias-pill.ts), which uses refit; and the
//      patch switcher (patch-switcher.ts)
//   3. on pages with a table, in page/listing/table/ (the home page's in page/listing/home/):
//      a. the sortable headers (sort-headers.ts)
//      b. a read of the rows (read-rows.ts)
//      c. the home page's cards, tiles and timeline (home.ts), which retitle the heading
//      d. the summary and the parent link (read-rows.ts)
//      e. the order nginx gave, for a listing sorted by size or date (nginx-order.ts)
//      f. names cut to fit (name-fit.ts)
//      g. row icons, thumbnails and relative dates (row-details.ts: in chunks, so a folder of
//         10,000 entries does not block the page)
//      h. the list or grid view (view-switch.ts)
//      i. marking the rows near the screen (rows-near-screen.ts)
//      j. the filter (filter-box.ts) and the sort (sort-rows.ts)
// The table and the current view are kept in table/listing-state.ts; every other value belongs to
// one module, which the others read through functions.
import { $ } from "../../shared/dom.ts";
import { initAliasPill } from "./crumbs/alias-pill.ts";
import { initCrumbs } from "./crumbs/crumbs.ts";
import { initPatchSwitcher } from "./crumbs/patch-switcher.ts";
import { initHome } from "./home/home.ts";
import { initFilter } from "./table/filter-box.ts";
import { bindTable } from "./table/listing-state.ts";
import { initNames } from "./table/name-fit.ts";
import { initArrange } from "./table/nginx-order.ts";
import { initRead, initUp } from "./table/read-rows.ts";
import { initEnhance } from "./table/row-details.ts";
import { initBand } from "./table/rows-near-screen.ts";
import { initHeaders } from "./table/sort-headers.ts";
import { initSort } from "./table/sort-rows.ts";
import { initView } from "./table/view-switch.ts";
import { initToolbar } from "./toolbar.ts";

/**
 * Sets up the listing's card: the bar, the breadcrumbs and, where the page has one, the table.
 *
 * @returns `table`, the listing's table (null when the page has none), and `count`, the number of
 *   rows in this folder (not counting the parent link), for the page description (initSeo)
 */
export function initListing() {
  initToolbar();
  // heading: the page's h1 (the breadcrumbs); refit: fits the breadcrumbs again after a change.
  const { heading, refit } = initCrumbs();
  initAliasPill(refit);
  initPatchSwitcher();

  let count = 0;
  const table = $("#list") as HTMLTableElement | null;
  if (table) {
    bindTable(table);
    initHeaders();
    count = initRead();
    initHome(heading);
    initUp();
    initArrange();
    initNames();
    initEnhance();
    initView();
    initBand();
    initFilter();
    initSort();
  }
  return { table, count };
}
