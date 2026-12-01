// One sort of the listing: the rows (or vlist's arrays) reordered as nginx orders them, the heads'
// links flipped, the query written into the URL
import { SORT_EVENT, sendEvent } from "../../../lib/events";
import { bytesOf, decodeSafely, orderRows, timestamp } from "../../../lib/rows";
import type { ExactValues } from "./exact";

/** vlist's table body, with the rows it took over as arrays */
type VirtualBody = HTMLElement & {
  cd?: VirtualRows;
};

/** the rows vlist took over, one array per field */
interface VirtualRows {
  href: string[];
  name: string[];
  size: string[];
  date: string[];
}

/** one row as the sort compares it */
interface SortEntry {
  /** index in the current order */
  index: number;
  name: string;
  isFolder: boolean;
  /** size in bytes (-1 for a folder) */
  size: number;
  /** modified, ms since 1970 */
  modified: number;
}

/** a sort: the column (an index in COLUMN_KEYS) and its direction */
export interface SortOrder {
  column: number;
  descending: boolean;
}

/** nginx's ?C= per column: name, size, date */
export const COLUMN_KEYS = ["N", "S", "M"];

/** sorts the listing by a column as nginx would, in place */
export function sortRows(list: HTMLElement, order: SortOrder, exact: ExactValues | null) {
  const query = `?C=${COLUMN_KEYS[order.column]}&O=${directionKey(order.descending)}`;
  // folders carry the order into their links, as nginx writes them ("x/?C=S&O=A")
  const carryOrder = (href: string) => {
    const path = href.split("?")[0];
    return path.endsWith("/") ? path + query : href;
  };
  const virtualRows = list.querySelector<VirtualBody>("tbody.is-virtual")?.cd;
  const tableBody = list.querySelector<HTMLTableSectionElement>("tbody:not(.is-virtual)");

  let newOrder: number[] = [];
  if (virtualRows) {
    newOrder = sortedOrder(virtualEntries(virtualRows, exact), order);
    reorderVirtualRows(virtualRows, newOrder, carryOrder);
  } else if (tableBody) {
    const tableRows = sortableRows(tableBody);
    newOrder = sortedOrder(tableEntries(tableRows, exact), order);
    const sortedRows = newOrder.map((index) => tableRows[index]);
    reorderTableRows(tableBody, sortedRows, carryOrder);
    tableBody.querySelector("tr.up a")?.setAttribute("href", `../${query}`);
  }
  // the shared row model (details, grid) in the same order, with the same links
  orderRows(newOrder, carryOrder);

  markHeads(list, order);
  writeOrderIntoUrl(order);
  // vlist and the grid repaint from the reordered rows
  sendEvent(SORT_EVENT);
}

/** nginx's ?O= for a direction */
function directionKey(descending: boolean) {
  return descending ? "D" : "A";
}

/** vlist's rows as entries, in their current order */
function virtualEntries(virtualRows: VirtualRows, exact: ExactValues | null) {
  return virtualRows.href.map((href, i) =>
    sortEntry(
      { index: i, href, sizeText: virtualRows.size[i], dateText: virtualRows.date[i] },
      exact,
    ),
  );
}

/** the table's rows that sort: every row with a link but the parent row, which stays first */
function sortableRows(tableBody: HTMLTableSectionElement) {
  return [...tableBody.rows].filter((tableRow) => {
    const linkHref = rowLink(tableRow)?.getAttribute("href") ?? "";
    return linkHref !== "" && linkHref.split("?")[0] !== "../";
  });
}

function rowLink(tableRow: HTMLTableRowElement) {
  return tableRow.cells[0]?.firstElementChild;
}

/** the table's rows as entries, in their current order */
function tableEntries(tableRows: HTMLTableRowElement[], exact: ExactValues | null) {
  return tableRows.map((tableRow, i) => {
    const [, sizeCell, dateCell] = tableRow.cells;
    const href = rowLink(tableRow)?.getAttribute("href") ?? "";
    const sizeText = sizeCell?.dataset.s || sizeCell?.textContent || "";
    const dateText = dateCell?.dataset.d || dateCell?.textContent || "";
    return sortEntry({ index: i, href, sizeText, dateText }, exact);
  });
}

/** one row as the sort compares it: the exact size and date where known, else the shown ones */
function sortEntry(
  row: { index: number; href: string; sizeText: string; dateText: string },
  exact: ExactValues | null,
): SortEntry {
  const path = row.href.split("?")[0];
  const isFolder = path.endsWith("/");
  const name = decodeSafely(path).replace(/\/$/, "");
  const exactEntry = exact?.get(name);
  return {
    index: row.index,
    name,
    isFolder,
    size: entrySize(exactEntry, isFolder, row.sizeText),
    modified: exactEntry?.[1] || timestamp(row.dateText),
  };
}

function entrySize(exactEntry: [number, number] | undefined, isFolder: boolean, sizeText: string) {
  if (exactEntry && exactEntry[0] >= 0) {
    return exactEntry[0];
  }
  if (isFolder) {
    return -1;
  }
  return bytesOf(sizeText);
}

/** the entries' indexes in nginx's order: folders first in both directions, then the column, then
 *  the name */
function sortedOrder(entries: SortEntry[], order: SortOrder) {
  const byColumn = COMPARE_BY_COLUMN[order.column] ?? keepOrder;
  const direction = order.descending ? -1 : 1;
  entries.sort((a, b) => {
    if (a.isFolder !== b.isFolder) {
      return a.isFolder ? -1 : 1;
    }
    return direction * (byColumn(a, b) || byName(a, b));
  });
  return entries.map((entry) => entry.index);
}

/** folders have no size: they keep their order, then go by name */
const bySize = (a: SortEntry, b: SortEntry) => (a.isFolder ? 0 : a.size - b.size);
const byModified = (a: SortEntry, b: SortEntry) => a.modified - b.modified;
/** the column's own comparison, by its index in COLUMN_KEYS (names compare in byName) */
const COMPARE_BY_COLUMN = [keepOrder, bySize, byModified];

function keepOrder() {
  return 0;
}

/** names compared byte-wise, case sensitive, as nginx does */
const byName = (a: SortEntry, b: SortEntry) => {
  if (a.name < b.name) {
    return -1;
  }
  if (a.name > b.name) {
    return 1;
  }
  return 0;
};

/** puts vlist's arrays in the new order, with the order carried into the folders' links */
function reorderVirtualRows(
  virtualRows: VirtualRows,
  newOrder: number[],
  carryOrder: (href: string) => string,
) {
  for (const field of ["href", "name", "size", "date"] as const) {
    const previous = virtualRows[field].slice();
    for (let j = 0; j < newOrder.length; j++) {
      virtualRows[field][j] = previous[newOrder[j]];
    }
  }
  for (let j = 0; j < virtualRows.href.length; j++) {
    virtualRows.href[j] = carryOrder(virtualRows.href[j]);
  }
}

/** moves the table's rows into the new order (one fragment), with the order carried into the
 *  folders' links */
function reorderTableRows(
  tableBody: HTMLTableSectionElement,
  sortedRows: HTMLTableRowElement[],
  carryOrder: (href: string) => string,
) {
  const fragment = document.createDocumentFragment();
  for (const tableRow of sortedRows) {
    const link = rowLink(tableRow);
    const linkHref = link?.getAttribute("href");
    if (link && linkHref) {
      link.setAttribute("href", carryOrder(linkHref));
    }
    fragment.append(tableRow);
  }
  tableBody.append(fragment);
}

// heads: the active one marked; its label and arrow both flip the order, the others sort
// ascending on the label and descending on the arrow (nginx's own links)
function markHeads(list: HTMLElement, order: SortOrder) {
  list.querySelectorAll<HTMLElement>("thead th").forEach((headCell, i) => {
    const [labelLink, arrowLink] = headCell.querySelectorAll("a");
    if (!arrowLink) {
      return;
    }
    const isActive = i === order.column;
    const columnKey = COLUMN_KEYS[i];
    const labelDescends = isActive && !order.descending;
    const arrowAscends = isActive && order.descending;
    labelLink.setAttribute("href", `?C=${columnKey}&O=${labelDescends ? "D" : "A"}`);
    arrowLink.setAttribute("href", `?C=${columnKey}&O=${arrowAscends ? "A" : "D"}`);
    headCell.className = headClass(isActive, order.descending);
    if (isActive) {
      headCell.ariaSort = order.descending ? "descending" : "ascending";
    } else {
      headCell.removeAttribute("aria-sort");
    }
  });
}

function headClass(isActive: boolean, descending: boolean) {
  if (!isActive) {
    return "";
  }
  return descending ? "on is-descending" : "on";
}

/** the same query in the URL, so a reload, Back or a shared link gets this order from nginx */
function writeOrderIntoUrl(order: SortOrder) {
  const url = new URL(location.href);
  url.searchParams.set("C", COLUMN_KEYS[order.column]);
  url.searchParams.set("O", directionKey(order.descending));
  if (url.hash === "#list") {
    url.hash = "";
  }
  history.replaceState(history.state, "", url);
}
