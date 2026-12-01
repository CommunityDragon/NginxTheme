// Puts the rows in the order nginx would list them for a sort column (N, S, M) and order (A, D):
// folders first, then by the column, ties by name. Used by the sort (sort-rows.ts) and, for
// listings nginx sorted by size or date, once at the start (initArrange).

import { parseNginxTime, parseSize } from "../../../shared/format.ts";
import { pathSegments } from "../../../shared/page.ts";
import { listingState } from "./listing-state.ts";
import { rowNames, tableBody } from "./read-rows.ts";
import { currentSortColumn, currentSortOrder } from "./sort-headers.ts";
import type { Key, Row, SortColumn, SortOrder } from "./types.ts";

/**
 * Each row's sort key. The first arrangeRows call makes it, and isSortedAsFolder() reads it
 * afterwards to tell which rows are folders. Set by arrangeRows.
 */
let sortKeys: Map<Row, Key>;

/** Whether `row` is a folder, by its sort key (the first key is the folder flag). */
export const isSortedAsFolder = (row: Row) => sortKeys.get(row)![0] === 1;

/** Three-way comparison for a sort: negative, zero or positive. Works for strings and numbers. */
const compareValues = (left: string | number, right: string | number) => {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
};

/**
 * Puts listingState.rows in that order, reordering rowNames with them and moving the rows in the
 * table as well.
 *
 * @param column 'N' (name), 'S' (size) or 'M' (modified)
 * @param order 'A' (ascending) or 'D' (descending)
 */
export const arrangeRows = (column: SortColumn, order: SortOrder) => {
  // The first call builds each row's key [folder, name, bytes, time] from the cells as nginx wrote
  // them. Once a row is enhanced, the original size and time text are kept in the cells' titles.
  sortKeys ??= new Map<Row, Key>(
    listingState.rows.map((row) => {
      const [nameCell, sizeCell, modifiedCell] = row.cells;
      const link = nameCell.firstChild;
      // An enhanced time cell holds the original text plus " UTC" in its title; strip that again.
      const modifiedText = modifiedCell.title
        ? modifiedCell.title.slice(0, -4)
        : modifiedCell.textContent;
      return [
        row,
        [
          // a folder's link ends in "/", possibly followed by a query
          +/\/(\?|$)/.test(link.getAttribute("href")!),
          // the link's title wins over its text, if it has one
          (link.title || link.textContent).replace(/\/$/, ""),
          parseSize(sizeCell.title || sizeCell.textContent),
          // a row with no time shows "-", which is too short to parse
          modifiedText.length > 10 ? parseNginxTime(modifiedText) : 0,
        ],
      ];
    }),
  );

  // the position in the key to sort by: 1 name, 2 size, 3 modified time
  const keyIndex = ({ N: 1, S: 2, M: 3 } as Record<string, number>)[column];
  const direction = order === "D" ? -1 : 1;
  const rowKeys = listingState.rows.map((row) => sortKeys.get(row)!);

  // Sort the row positions rather than the rows. Folders always come first (their flag is 1);
  // then the chosen column in the chosen direction; remaining ties are broken by name, always
  // ascending.
  const sortedIndexes = rowKeys
    .map((_, index) => index)
    .sort(
      (leftIndex, rightIndex) =>
        rowKeys[rightIndex][0] - rowKeys[leftIndex][0] ||
        compareValues(rowKeys[leftIndex][keyIndex], rowKeys[rightIndex][keyIndex]) * direction ||
        compareValues(rowKeys[leftIndex][1], rowKeys[rightIndex][1]),
    );

  // Apply the new order to the rows and to the names that go with them.
  const previousNames = rowNames.slice();
  listingState.rows = sortedIndexes.map((index) => listingState.rows[index]);
  sortedIndexes.forEach((oldIndex, newIndex) => {
    rowNames[newIndex] = previousNames[oldIndex];
  });

  // Appending the rows to a fragment and then to the body moves them in one go.
  const fragment = document.createDocumentFragment();
  for (const row of listingState.rows) fragment.append(row);
  // Rows are not scroll anchors while they move, or the page would follow one of them.
  listingState.table.style.overflowAnchor = "none";
  tableBody.append(fragment);
  requestAnimationFrame(() => listingState.table.style.removeProperty("overflow-anchor"));
};

/**
 * Applies a size or date sort that nginx already did. nginx sorts by the exact bytes and
 * seconds, but the page only has what it shows ("29.1 KiB", minutes), so a click here breaks
 * those ties by name. Arranging an nginx-sorted listing once at the start gives it the same
 * order. Otherwise a reload, a shared link or the back button would shuffle the rows that a click
 * had put in place.
 */
export function initArrange() {
  const column = currentSortColumn();
  if (pathSegments.length && (column === "S" || column === "M"))
    arrangeRows(column, currentSortOrder());
}
