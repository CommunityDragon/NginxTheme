// Reads the rows fancyindex wrote, once: sets the parent link ("../") apart, collects the lower
// case names the filter searches, and works out the totals for the folder's summary. Called by
// initListing (page/listing/listing.ts); the other listing modules import the results as bindings
// from here.

import { $ } from "../../../shared/dom.ts";
import { formatSize, parseSize } from "../../../shared/format.ts";
import { THUMBNAIL_FILE } from "../../../shared/icons.ts";
import { plural } from "../../../shared/text.ts";
import { listingState } from "./listing-state.ts";
import type { Row } from "./types.ts";

/** The table's body, which holds the rows. Set by initRead. */
export let tableBody: HTMLTableSectionElement;

/**
 * Each row's name in lower case, in the same order as listingState.rows, so the filter can match
 * on names[i] for rows[i]. Whoever reorders or drops rows (initHome, arrangeRows) reorders this
 * array with them. Set by initRead.
 */
export let rowNames: string[];

/** How many files (not folders) the folder holds. Used to decide on the first view. */
export let fileCount: number;

/** How many of those files are images (THUMBNAIL_FILE). Used to decide on the first view. */
export let imageCount: number;

/** The folder's summary line, for example "3 folders · 12 files · 4.1 MiB". */
export let folderSummary: string;

/**
 * The element that shows the summary (#listing-count). The filter replaces its text while it is
 * active.
 */
export let summaryElement: HTMLElement;

/** The parent link's row ("../"), where the folder has one. Set by initUp. */
export let parentRow: Row | null;

/**
 * Reads the rows into listingState.rows and works out the names, counts and summary.
 * Returns how many rows there are in this folder, not counting the parent link.
 */
export function initRead() {
  tableBody = listingState.table.tBodies[0];
  listingState.rows = [...tableBody.rows] as Row[];

  // The parent link keeps the sort too ("../?C=S&O=D"), and nginx always lists it first. Take it
  // out of the rows and mark it with the class "parent-row".
  if (/^\.\.\/(\?|$)/.test(listingState.rows[0]?.cells[0].firstChild.getAttribute("href") || ""))
    listingState.rows.shift()!.className = "parent-row";

  // One cheap pass over the rows: the names for the filter and the totals for the summary.
  rowNames = [];
  let folderCount = 0;
  let totalBytes = 0;
  imageCount = 0;
  for (const row of listingState.rows) {
    const name = row.cells[0].firstChild.textContent;
    rowNames.push(name.toLowerCase());
    // nginx lists a folder's name with a trailing slash
    if (name.endsWith("/")) folderCount++;
    else {
      totalBytes += parseSize(row.cells[1].textContent);
      if (THUMBNAIL_FILE.test(name)) imageCount++;
    }
  }
  fileCount = listingState.rows.length - folderCount;
  // Parts that are zero are left out, and a folder with nothing in it says so.
  folderSummary =
    [
      folderCount && plural(folderCount, "folder"),
      fileCount && plural(fileCount, "file"),
      fileCount && formatSize(totalBytes),
    ]
      .filter(Boolean)
      .join(" · ") || "Empty folder";
  summaryElement = $("#listing-count");
  return listingState.rows.length;
}

/**
 * Shows the summary, and gives the parent link's row its own content: an arrow and "Parent
 * folder", with no size or date.
 */
export function initUp() {
  summaryElement.textContent = folderSummary;
  parentRow = listingState.table.querySelector(".parent-row") as Row | null;
  if (parentRow) {
    parentRow.cells[0].firstChild.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg><span>Parent folder</span>';
    // empty size and modified cells
    parentRow.cells[2].textContent = parentRow.cells[1].textContent = "";
  }
}
