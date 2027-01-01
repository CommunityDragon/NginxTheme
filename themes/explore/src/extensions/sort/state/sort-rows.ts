// One sort of the listing: the rows (or vlist's arrays) reordered as nginx orders them, the heads'
// links flipped, the query written into the URL
import { SORT_EVENT, sendEvent } from "../../../lib/events";
import { writeListingUrl } from "../../../lib/listing-url";
import {
  bytesOf,
  decodeSafely,
  type ListRows,
  orderRows,
  type Row,
  timestamp,
} from "../../../lib/rows";
import type { ExactValues } from "./exact";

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

/** sorts the listing by a column as nginx would, in place: the table's rows, or on a big listing
 *  the vlist extension's (virtualRows, its list:rows answer) */
export function sortRows(
  list: HTMLElement,
  order: SortOrder,
  exact: ExactValues | null,
  virtualRows: ListRows | undefined,
) {
  const query = `?C=${COLUMN_KEYS[order.column]}&O=${directionKey(order.descending)}`;
  // folders carry the order into their links, as nginx writes them ("x/?C=S&O=A")
  const carryOrder = (href: string) => {
    const path = href.split("?")[0];
    return path.endsWith("/") ? path + query : href;
  };
  const tableBody = list.querySelector<HTMLTableSectionElement>("tbody:not(.is-virtual)");

  let newOrder: number[] = [];
  if (virtualRows) {
    newOrder = sortedOrder(virtualEntries(virtualRows, exact), order);
    reorderListRows(virtualRows, newOrder, carryOrder);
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

/** What the listing looked like before the first sort: restore() puts it back (the order of the
 *  table's rows or vlist's arrays, the links, the heads, the URL's C and O) */
export function captureOrder(list: HTMLElement, virtualRows: ListRows | undefined, rows: Row[]) {
  const tableBody = list.querySelector<HTMLTableSectionElement>("tbody:not(.is-virtual)");
  const tableRows = tableBody ? [...tableBody.rows] : [];
  const rowHrefs = tableRows.map((tableRow) => rowLink(tableRow)?.getAttribute("href") ?? null);
  const upLink = tableBody?.querySelector("tr.up a");
  const upHref = upLink?.getAttribute("href") ?? null;
  const virtual = virtualRows && {
    href: virtualRows.href.slice(),
    name: virtualRows.name.slice(),
    size: virtualRows.size.slice(),
    date: virtualRows.date.slice(),
  };
  const modelRows = rows.map((row) => ({ row, href: row.href }));
  const heads = [...list.querySelectorAll<HTMLElement>("thead th")].map((headCell) => ({
    headCell,
    className: headCell.className,
    ariaSort: headCell.getAttribute("aria-sort"),
    hrefs: [...headCell.querySelectorAll("a")].map(
      (anchor) => [anchor, anchor.getAttribute("href")] as const,
    ),
  }));
  const params = new URL(location.href).searchParams;
  const urlC = params.get("C");
  const urlO = params.get("O");

  const restoreTable = () => {
    if (!tableBody) {
      return;
    }
    const fragment = document.createDocumentFragment();
    tableRows.forEach((tableRow, i) => {
      const href = rowHrefs[i];
      const link = rowLink(tableRow);
      if (link && href !== null) {
        link.setAttribute("href", href);
      }
      fragment.append(tableRow);
    });
    tableBody.append(fragment);
    if (upLink && upHref !== null) {
      upLink.setAttribute("href", upHref);
    }
  };
  const restoreRowArrays = () => {
    if (virtual && virtualRows) {
      for (const field of ["href", "name", "size", "date"] as const) {
        virtualRows[field].splice(0, virtualRows[field].length, ...virtual[field]);
      }
    }
    rows.splice(0, rows.length, ...modelRows.map((entry) => entry.row));
    for (const { row, href } of modelRows) {
      row.href = href;
    }
  };
  const restoreHeads = () => {
    for (const { headCell, className, ariaSort, hrefs } of heads) {
      headCell.className = className;
      if (ariaSort === null) {
        headCell.removeAttribute("aria-sort");
      } else {
        headCell.setAttribute("aria-sort", ariaSort);
      }
      for (const [link, href] of hrefs) {
        if (href !== null) {
          link.setAttribute("href", href);
        }
      }
    }
  };
  const restoreUrl = () => {
    const url = new URL(location.href);
    for (const [key, value] of [
      ["C", urlC],
      ["O", urlO],
    ] as const) {
      if (value === null) {
        url.searchParams.delete(key);
      } else {
        url.searchParams.set(key, value);
      }
    }
    writeListingUrl(url);
  };

  return function restore() {
    restoreTable();
    restoreRowArrays();
    restoreHeads();
    restoreUrl();
    sendEvent(SORT_EVENT);
  };
}

/** nginx's ?O= for a direction */
function directionKey(descending: boolean) {
  return descending ? "D" : "A";
}

/** vlist's rows as entries, in their current order */
function virtualEntries(virtualRows: ListRows, exact: ExactValues | null) {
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
function reorderListRows(
  virtualRows: ListRows,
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
  writeListingUrl(url);
}
