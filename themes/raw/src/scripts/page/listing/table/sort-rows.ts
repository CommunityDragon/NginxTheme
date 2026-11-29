// Sorting by a header click. The rows that are already on the page are rearranged (nginx-order.ts),
// so nothing reloads and the page stays where it is. The URL and the links that carry the sort
// (the parent link and the folders) are updated too, so a reload or a shared link lists the same
// order. Called by initListing (page/listing/listing.ts) last.
import { pathSegments } from "../../../shared/page.ts";
import { listingState } from "./listing-state.ts";
import { arrangeRows, sortKeys } from "./nginx-order.ts";
import { parentRow } from "./read-rows.ts";
import { markRowsAfterLayout } from "./rows-near-screen.ts";
import { updateHeaders } from "./sort-headers.ts";
import type { SortColumn, SortOrder } from "./types.ts";

/**
 * Sorts the rows by a column ('N', 'S' or 'M') and order ('A' or 'D') and updates the page's links.
 */
const sortBy = (column: SortColumn, order: SortOrder) => {
  arrangeRows(column, order);
  // the list of shown rows is out of date now
  listingState.shownRows = null;
  markRowsAfterLayout();
  listingState.sortColumn = column;
  listingState.sortOrder = order;
  updateHeaders();

  // put the sort into the address bar without adding a history entry
  const query = new URLSearchParams(location.search);
  query.set("C", column);
  query.set("O", order);
  history.replaceState(history.state, "", `?${query}${location.hash}`);

  // Links to folders (and the parent link) carry the sort on, so it follows as you go deeper.
  const sortQuery = `?C=${column}&O=${order}`;
  if (parentRow) parentRow.cells[0].firstChild.setAttribute("href", `../${sortQuery}`);
  for (const row of listingState.rows) {
    const link = row.cells[0].firstChild;
    // the first key is the folder flag
    if (sortKeys.get(row)![0])
      link.setAttribute("href", link.getAttribute("href")!.replace(/\?.*$/, "") + sortQuery);
  }
};

/**
 * Sorts on a plain click of a header. A click in a new tab, or with any modifier key held,
 * follows the link to nginx's own sort instead. The home page is not sortable.
 */
export function initSort() {
  listingState.table.tHead!.onclick = (event) => {
    const link = (event.target as Element).closest("a");
    if (
      !link ||
      !pathSegments.length ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    const column = (link.parentNode as HTMLElement).dataset.column as SortColumn;
    // clicking the sorted column reverses it, any other starts ascending
    sortBy(
      column,
      column === listingState.sortColumn && listingState.sortOrder === "A" ? "D" : "A",
    );
  };
}
