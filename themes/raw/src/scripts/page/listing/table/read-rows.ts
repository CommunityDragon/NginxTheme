// Reads the rows fancyindex wrote, once: sets the parent link ("../") apart, collects the lower
// case names the filter searches, and works out the totals for the folder's summary. Called by
// initListing (page/listing/listing.ts). The other listing modules read the results through the
// functions below (folderRows(), rowNames(), ...), and change the rows only through keepOnlyRows()
// and reorderRows(), which keep the names in step.

import { $ } from "../../../shared/dom.ts";
import { t } from "../../../shared/edition.ts";
import { formatSize, parseSize } from "../../../shared/format.ts";
import { THUMBNAIL_FILE } from "../../../shared/icons.ts";
import { plural } from "../../../shared/text.ts";
import { listingTable } from "./listing-state.ts";
import type { Row } from "./types.ts";

/** The table's body, which holds the rows. Set by initRead. */
let tableBodyElement: HTMLTableSectionElement;

/**
 * The rows of this folder (not the parent link), in the order they are shown. They start as nginx
 * listed them (initRead), shrink to this season's patches on the home page (keepOnlyRows(), from
 * initHome), and are reordered by each sort (reorderRows(), from arrangeRows in nginx-order.ts).
 */
let rows: Row[];

/**
 * Each row's name in lower case, in the same order as rows, so the filter can match on names[i]
 * for rows[i]. keepOnlyRows() and reorderRows() change it along with the rows. Set by initRead.
 */
let names: string[];

/** How many files (not folders) the folder holds. Used to decide on the first view. */
let filesInFolder: number;

/** How many of those files are images (THUMBNAIL_FILE). Used to decide on the first view. */
let imagesInFolder: number;

/** The folder's summary line, for example "3 folders · 12 files · 4.1 MiB". */
let folderSummary: string;

/**
 * The element that shows the summary (#listing-count). The filter replaces its text while it is
 * active (showInSummary()).
 */
let summaryElement: HTMLElement;

/** The parent link's row ("../"), where the folder has one. Set by initUp. */
let parentLinkRow: Row | null;

/** The table's body, which holds the rows. */
export const tableBody = () => tableBodyElement;

/** The rows of this folder (not the parent link), in the order they are shown. */
export const folderRows = () => rows;

/** Each row's name in lower case, in the same order as folderRows(). */
export const rowNames = () => names;

/** How many files (not folders) the folder holds. */
export const fileCount = () => filesInFolder;

/** How many of the folder's files are images (THUMBNAIL_FILE). */
export const imageCount = () => imagesInFolder;

/** The parent link's row ("../"), where the folder has one. */
export const parentRow = () => parentLinkRow;

/**
 * Reads the rows into folderRows() and works out the names, counts and summary.
 * Returns how many rows there are in this folder, not counting the parent link.
 */
export function initRead() {
  tableBodyElement = listingTable().tBodies[0];
  rows = [...tableBodyElement.rows] as Row[];

  // The parent link keeps the sort too ("../?C=S&O=D"), and nginx always lists it first. Take it
  // out of the rows and mark it with the class "parent-row".
  if (/^\.\.\/(\?|$)/.test(rows[0]?.cells[0].firstChild.getAttribute("href") || "")) {
    rows.shift()!.className = "parent-row";
  }

  // One cheap pass over the rows: the names for the filter and the totals for the summary.
  names = [];
  let folderCount = 0;
  let totalBytes = 0;
  imagesInFolder = 0;
  for (const row of rows) {
    const name = row.cells[0].firstChild.textContent;
    names.push(name.toLowerCase());
    // nginx lists a folder's name with a trailing slash
    if (name.endsWith("/")) {
      folderCount++;
    } else {
      totalBytes += parseSize(row.cells[1].textContent);
      if (THUMBNAIL_FILE.test(name)) {
        imagesInFolder++;
      }
    }
  }
  filesInFolder = rows.length - folderCount;
  // Parts that are zero are left out, and a folder with nothing in it says so.
  folderSummary =
    [
      folderCount && plural(folderCount, "{0} folder", "{0} folders"),
      filesInFolder && plural(filesInFolder, "{0} file", "{0} files"),
      filesInFolder && formatSize(totalBytes),
    ]
      .filter(Boolean)
      .join(" · ") || t("Empty folder");
  summaryElement = $("#listing-count");
  return rows.length;
}

/**
 * Keeps only `keptRows` as the folder's rows (the home page keeps this season's patches), and
 * reads their names again.
 */
export function keepOnlyRows(keptRows: Row[]) {
  rows = keptRows;
  names.length = 0;
  for (const row of rows) {
    names.push(row.cells[0].firstChild.textContent.toLowerCase());
  }
}

/**
 * Puts the rows, and their names with them, in a new order: the row at sortedIndexes[i] becomes
 * row i. The rows in the table are moved by the caller (arrangeRows in nginx-order.ts).
 */
export function reorderRows(sortedIndexes: number[]) {
  const previousNames = names.slice();
  rows = sortedIndexes.map((index) => rows[index]);
  sortedIndexes.forEach((oldIndex, newIndex) => {
    names[newIndex] = previousNames[oldIndex];
  });
}

/** Shows `text` in place of the folder's summary: how many rows the filter left. */
export function showInSummary(text: string) {
  summaryElement.textContent = text;
}

/** Shows the folder's summary again. */
export function showFolderSummary() {
  summaryElement.textContent = folderSummary;
}

/**
 * Shows the summary, and gives the parent link's row its own content: an arrow and "Parent
 * folder", with no size or date.
 */
export function initUp() {
  showFolderSummary();
  parentLinkRow = listingTable().querySelector(".parent-row") as Row | null;
  if (parentLinkRow) {
    parentLinkRow.cells[0].firstChild.innerHTML = `<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg><span>${t("Parent folder")}</span>`;
    // empty size and modified cells
    parentLinkRow.cells[1].textContent = "";
    parentLinkRow.cells[2].textContent = "";
  }
}
