// One sort of the listing: the rows (or vlist's arrays) reordered as nginx orders them, the heads'
// links flipped, the query written into the URL
import { SORT_EVENT, sendEvent } from "../../../lib/events";
import { bytesOf, decodeSafely, orderRows, timestamp } from "../../../lib/rows";

/** vlist's table body, with the rows it took over as arrays */
type VirtualBody = HTMLElement & {
  cd?: { href: string[]; name: string[]; size: string[]; date: string[] };
};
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
/** nginx's ?C= per column: name, size, date */
export const COLUMN_KEYS = ["N", "S", "M"];

/** sorts the listing by a column (an index in COLUMN_KEYS) as nginx would, in place */
export function sortRows(
  list: HTMLElement,
  column: number,
  descending: boolean,
  exact: Map<string, [number, number]> | null,
) {
  const doc = document;
  const query = `?C=${COLUMN_KEYS[column]}&O=${descending ? "D" : "A"}`;
  const virtualRows = list.querySelector<VirtualBody>("tbody.is-virtual")?.cd;
  const tableBody = list.querySelector<HTMLTableSectionElement>("tbody:not(.is-virtual)");
  // the rows as entries, in their current order (the parent row stays first and out of it)
  const tableRows: HTMLTableRowElement[] = [];
  const entries: SortEntry[] = [];
  const add = (href: string, sizeText: string, dateText: string) => {
    const path = href.split("?")[0];
    const isFolder = path.endsWith("/");
    const name = decodeSafely(path).replace(/\/$/, "");
    const exactEntry = exact?.get(name);
    entries.push({
      index: entries.length,
      name,
      isFolder,
      size: exactEntry && exactEntry[0] >= 0 ? exactEntry[0] : isFolder ? -1 : bytesOf(sizeText),
      modified: exactEntry?.[1] || timestamp(dateText),
    });
  };
  if (virtualRows)
    for (let i = 0; i < virtualRows.href.length; i++)
      add(virtualRows.href[i], virtualRows.size[i], virtualRows.date[i]);
  else if (tableBody)
    for (const tableRow of tableBody.rows) {
      const linkHref = tableRow.cells[0]?.firstElementChild?.getAttribute("href");
      if (!linkHref || linkHref.split("?")[0] === "../") continue;
      const [, sizeCell, dateCell] = tableRow.cells;
      tableRows.push(tableRow);
      add(
        linkHref,
        sizeCell?.dataset.s || sizeCell?.textContent || "",
        dateCell?.dataset.d || dateCell?.textContent || "",
      );
    }
  const byName = (a: SortEntry, b: SortEntry) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  const byColumn =
    column === 1
      ? (a: SortEntry, b: SortEntry) => (a.isFolder ? 0 : a.size - b.size)
      : column === 2
        ? (a: SortEntry, b: SortEntry) => a.modified - b.modified
        : () => 0;
  const direction = descending ? -1 : 1;
  entries.sort((a, b) =>
    a.isFolder !== b.isFolder
      ? a.isFolder
        ? -1
        : 1
      : direction * (byColumn(a, b) || byName(a, b)),
  );
  const newOrder = entries.map((entry) => entry.index);

  // folders carry the order into their links, as nginx writes them ("x/?C=S&O=A")
  const carryOrder = (href: string) => {
    const path = href.split("?")[0];
    return path.endsWith("/") ? path + query : href;
  };
  if (virtualRows) {
    for (const field of ["href", "name", "size", "date"] as const) {
      const previous = virtualRows[field].slice();
      for (let j = 0; j < newOrder.length; j++) virtualRows[field][j] = previous[newOrder[j]];
    }
    for (let j = 0; j < virtualRows.href.length; j++)
      virtualRows.href[j] = carryOrder(virtualRows.href[j]);
  } else if (tableBody) {
    const fragment = doc.createDocumentFragment();
    for (const j of newOrder) {
      const tableRow = tableRows[j];
      const link = tableRow.cells[0]?.firstElementChild;
      const linkHref = link?.getAttribute("href");
      if (link && linkHref) link.setAttribute("href", carryOrder(linkHref));
      fragment.append(tableRow);
    }
    tableBody.append(fragment);
    const parentLink = tableBody.querySelector("tr.up a");
    if (parentLink) parentLink.setAttribute("href", `../${query}`);
  }
  // the shared row model (details, grid) in the same order, with the same links
  orderRows(newOrder, carryOrder);

  // heads: the active one marked; its label and arrow both flip the order, the others sort
  // ascending on the label and descending on the arrow (nginx's own links)
  list.querySelectorAll<HTMLElement>("thead th").forEach((headCell, i) => {
    const [labelLink, arrowLink] = headCell.querySelectorAll("a");
    if (!arrowLink) return;
    const active = i === column;
    const columnKey = COLUMN_KEYS[i];
    labelLink.setAttribute("href", `?C=${columnKey}&O=${active && !descending ? "D" : "A"}`);
    arrowLink.setAttribute(
      "href",
      `?C=${columnKey}&O=${active && !descending ? "D" : active ? "A" : "D"}`,
    );
    headCell.className = active ? (descending ? "on is-descending" : "on") : "";
    if (active) headCell.ariaSort = descending ? "descending" : "ascending";
    else headCell.removeAttribute("aria-sort");
  });

  const url = new URL(location.href);
  url.searchParams.set("C", COLUMN_KEYS[column]);
  url.searchParams.set("O", descending ? "D" : "A");
  if (url.hash === "#list") url.hash = "";
  history.replaceState(history.state, "", url);
  // vlist and the grid repaint from the reordered rows
  sendEvent(SORT_EVENT);
}
