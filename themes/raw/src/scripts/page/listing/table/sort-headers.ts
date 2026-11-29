// The sortable column headers. Each header is a link to nginx's own sort (?C=N|S|M&O=A|D), so a
// new tab, a reload or a shared link lists the same order. A plain click sorts the rows that are
// already on the page instead (see sort-rows.ts). Called by initListing (page/listing/listing.ts)
// first of all.
import { listingState } from "./listing-state.ts";
import type { SortColumn, SortOrder } from "./types.ts";

/**
 * The query string the page was loaded with. The home page checks it for a sort (initHome), and
 * initHeaders reads the starting sort from it. Set by initHeaders.
 */
export let pageQuery: URLSearchParams;

/**
 * Brings the headers in line with the current sort (listingState.sortColumn and
 * listingState.sortOrder): every link points at the order a click would switch to, the arrow shows
 * on the sorted column, and aria-sort tells assistive technology. It updates the existing elements
 * in place, so the header that was just clicked keeps keyboard focus.
 */
export const updateHeaders = () => {
  for (const headerCell of listingState.table.tHead!.rows[0].cells) {
    const isSorted = headerCell.dataset.column === listingState.sortColumn;

    // A click on the sorted column reverses it; a click on any other column starts ascending.
    const headerLink = headerCell.firstChild as Element;
    const isAscending = listingState.sortOrder === "A";
    const nextOrder = isSorted && isAscending ? "D" : "A";
    headerLink.setAttribute("href", `?C=${headerCell.dataset.column}&O=${nextOrder}`);

    // The arrow lives in the link's trailing <span>.
    let arrow = "";
    if (isSorted) arrow = isAscending ? "↑" : "↓";
    headerLink.lastChild!.textContent = arrow;

    if (isSorted) headerCell.setAttribute("aria-sort", isAscending ? "ascending" : "descending");
    else headerCell.removeAttribute("aria-sort");
  }
};

/** Writes the header row, with the sort the URL names (or nginx's default: by name, ascending). */
export function initHeaders() {
  pageQuery = new URLSearchParams(location.search);
  listingState.sortColumn = (pageQuery.get("C") || "N") as SortColumn;
  listingState.sortOrder = (pageQuery.get("O") || "A") as SortOrder;

  // One header per column: [sort column letter, label]. The empty span holds the sort arrow.
  listingState.table.tHead!.innerHTML = `<tr>${[
    ["N", "Name"],
    ["S", "Size"],
    ["M", "Modified"],
  ]
    .map(
      ([column, label]) =>
        `<th data-column="${column}"><a>${label}<span aria-hidden="true"></span></a></th>`,
    )
    .join("")}</tr>`;
  updateHeaders();
}
