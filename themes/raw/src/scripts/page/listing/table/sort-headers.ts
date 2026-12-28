// The sortable column headers. Each header is a link to nginx's own sort (?C=N|S|M&O=A|D), so a
// new tab, a reload or a shared link lists the same order. A plain click sorts the rows that are
// already on the page instead (see sort-rows.ts). Called by initListing (page/listing/listing.ts)
// first of all.
import { t } from "../../../shared/edition.ts";
import { listingTable } from "./listing-state.ts";
import type { SortColumn, SortOrder } from "./types.ts";

/**
 * The query string the page was loaded with. initHeaders reads the starting sort from it, and the
 * home page asks whether it names one (urlHasSort()). Set by initHeaders.
 */
let pageQuery: URLSearchParams;

/**
 * The column the rows are sorted by: 'N' (name), 'S' (size) or 'M' (modified), and the order: 'A'
 * (ascending) or 'D' (descending). They start as the ones in the URL, or nginx's default
 * (initHeaders), and then follow the last header click (showSort(), from sortBy in sort-rows.ts).
 */
let sortColumn: SortColumn;
let sortOrder: SortOrder;

/** The column the rows are sorted by now: 'N', 'S' or 'M'. */
export const currentSortColumn = () => sortColumn;

/** The order the rows are sorted in now: 'A' or 'D'. */
export const currentSortOrder = () => sortOrder;

/** Whether the URL the page was loaded with names a sort (?C=...). */
export const urlHasSort = () => pageQuery.has("C");

/** Shows that the rows are now sorted by `column` in `order`, in the headers. */
export function showSort(column: SortColumn, order: SortOrder) {
  sortColumn = column;
  sortOrder = order;
  updateHeaders();
}

/**
 * Brings the headers in line with the current sort (sortColumn and sortOrder): every link points
 * at the order a click would switch to, the arrow shows on the sorted column, and aria-sort tells
 * assistive technology. It updates the existing elements in place, so the header that was just
 * clicked keeps keyboard focus.
 */
const updateHeaders = () => {
  for (const headerCell of listingTable().tHead!.rows[0].cells) {
    const isSorted = headerCell.dataset.column === sortColumn;

    // A click on the sorted column reverses it; a click on any other column starts ascending.
    const headerLink = headerCell.firstChild as Element;
    const isAscending = sortOrder === "A";
    const nextOrder = isSorted && isAscending ? "D" : "A";
    headerLink.setAttribute("href", `?C=${headerCell.dataset.column}&O=${nextOrder}`);

    // The arrow lives in the link's trailing <span>.
    let arrow = "";
    if (isSorted) {
      arrow = isAscending ? "↑" : "↓";
    }
    headerLink.lastChild!.textContent = arrow;

    if (isSorted) {
      headerCell.setAttribute("aria-sort", isAscending ? "ascending" : "descending");
    } else {
      headerCell.removeAttribute("aria-sort");
    }
  }
};

/** Writes the header row, with the sort the URL names (or nginx's default: by name, ascending). */
export function initHeaders() {
  pageQuery = new URLSearchParams(location.search);
  sortColumn = (pageQuery.get("C") || "N") as SortColumn;
  sortOrder = (pageQuery.get("O") || "A") as SortOrder;

  // One header per column: [sort column letter, label]. The empty span holds the sort arrow.
  listingTable().tHead!.innerHTML = `<tr>${[
    ["N", t("Name")],
    ["S", t("Size")],
    ["M", t("Modified")],
  ]
    .map(
      ([column, label]) =>
        `<th data-column="${column}"><a>${label}<span aria-hidden="true"></span></a></th>`,
    )
    .join("")}</tr>`;
  updateHeaders();
}
