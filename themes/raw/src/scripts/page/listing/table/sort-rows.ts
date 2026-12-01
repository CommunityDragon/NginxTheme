// Sorting by a header click. The rows that are already on the page are rearranged (nginx-order.ts),
// so nothing reloads and the page stays where it is. The URL and the links that carry the sort
// (the parent link and the folders) are updated too, so a reload or a shared link lists the same
// order. Called by initListing (page/listing/listing.ts) last.
import { pathSegments } from "../../../shared/page.ts";
import { listingTable } from "./listing-state.ts";
import { arrangeRows, isSortedAsFolder } from "./nginx-order.ts";
import { folderRows, parentRow } from "./read-rows.ts";
import { forgetShownRows, markRowsAfterLayout } from "./rows-near-screen.ts";
import { currentSortColumn, currentSortOrder, showSort } from "./sort-headers.ts";
import type { SortColumn, SortOrder } from "./types.ts";

/**
 * Sorts the rows by a column ('N', 'S' or 'M') and order ('A' or 'D') and updates the page's links.
 */
const sortBy = (column: SortColumn, order: SortOrder) => {
  arrangeRows(column, order);
  // the list of shown rows is out of date now
  forgetShownRows();
  markRowsAfterLayout();
  showSort(column, order);

  // put the sort into the address bar without adding a history entry
  const query = new URLSearchParams(location.search);
  query.set("C", column);
  query.set("O", order);
  history.replaceState(history.state, "", `?${query}${location.hash}`);

  // Links to folders (and the parent link) carry the sort on, so it follows as you go deeper.
  const sortQuery = `?C=${column}&O=${order}`;
  const parent = parentRow();
  if (parent) {
    parent.cells[0].firstChild.setAttribute("href", `../${sortQuery}`);
  }
  for (const row of folderRows()) {
    const link = row.cells[0].firstChild;
    if (isSortedAsFolder(row)) {
      link.setAttribute("href", link.getAttribute("href")!.replace(/\?.*$/, "") + sortQuery);
    }
  }
};

/**
 * Sorts on a plain click of a header. A click in a new tab, or with any modifier key held,
 * follows the link to nginx's own sort instead. The home page is not sortable.
 */
export function initSort() {
  listingTable().tHead!.onclick = (event) => {
    const link = (event.target as Element).closest("a");
    if (
      !link ||
      !pathSegments.length ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    const column = (link.parentNode as HTMLElement).dataset.column as SortColumn;
    // clicking the sorted column reverses it, any other starts ascending
    sortBy(column, column === currentSortColumn() && currentSortOrder() === "A" ? "D" : "A");
  };
}
