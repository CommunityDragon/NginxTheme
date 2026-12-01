// Enhances the listing's rows: each gets an icon and a styled label in place of the plain link
// text, a formatted size and a relative date, plus the table roles for assistive technology (the
// list lays rows out as grids, see parts/listing-table.css, which may drop the native table
// semantics). The first screenful is done before the first paint; the rest follows in short
// chunks, so a folder of 10,000 entries does not block the page and taps and scrolls get in
// between. Called by initListing (page/listing/listing.ts); view-switch.ts also calls into it.

import { formatSize, nginxTimeAgo, parseSize } from "../../../shared/format.ts";
import { iconHtml, nameHtml, THUMBNAIL_FILE } from "../../../shared/icons.ts";
import { pagePath } from "../../../shared/page.ts";
import { isGridShowing, listingTable } from "./listing-state.ts";
import { fitNameToCell } from "./name-fit.ts";
import { folderRows, parentRow } from "./read-rows.ts";
import type { Row } from "./types.ts";

/**
 * The rows in the order nginx listed them, as enhanceRows indexes them. A sort may reorder the
 * folder's rows (folderRows()) while chunks are still to come, so the chunks walk this fixed copy
 * instead.
 * Set by initEnhance.
 */
let listedRows: Row[];

/**
 * Makes a thumbnail show its full-size image. A grid shows a small image at full size (iconHtml
 * keeps the address in data-full-src when the image is small enough); the thumbnail that is already
 * loaded stays until the full image replaces it. Does nothing for an image without data-full-src.
 */
export const loadFullImage = (image: HTMLImageElement) => {
  if (!image.dataset.fullSrc) {
    return;
  }
  image.src = image.dataset.fullSrc;
  image.classList.add("is-full-size");
  image.removeAttribute("data-full-src");
};

/** Images smaller than this are shown at full size in the grid view, instead of as thumbnails. */
const FULL_SIZE_LIMIT_BYTES = 300 * 1024;

/** Enhances the rows listedRows[from] up to listedRows[to - 1], skipping the ones done already. */
const enhanceRows = (from: number, to: number) => {
  for (let i = from; i < to; i++) {
    const row = listedRows[i];
    // A row that already has its role was enhanced early, to be measured (see measureTileHeight).
    if (!row.hasAttribute("role")) {
      enhanceRow(row);
    }
  }
};

/** Gives `row` its roles, its icon and styled name, and its size and time as people read them. */
function enhanceRow(row: Row) {
  const [nameCell, sizeCell, modifiedCell] = row.cells;
  row.setAttribute("role", "row");
  nameCell.setAttribute("role", "cell");
  sizeCell.setAttribute("role", "cell");
  modifiedCell.setAttribute("role", "cell");

  // The name cell's link: put the icon and the styled name in it.
  const link = nameCell.firstChild;
  const name = link.textContent;
  const size = sizeCell.textContent;
  const showFullSize = parseSize(size) < FULL_SIZE_LIMIT_BYTES;
  link.innerHTML =
    iconHtml(name, pagePath + link.getAttribute("href"), showFullSize) + nameHtml(name);
  // Names with an extension come as a ".file-name" label, which is cut to fit its cell
  // (name-fit.ts).
  if ((link.lastChild as Element).className === "file-name") {
    fitNameToCell(nameCell);
  }

  // A thumbnail's tile shows its empty square until the image is in
  // (parts/listing-grid.css: a.thumbnail-link::before).
  if (THUMBNAIL_FILE.test(name)) {
    link.className = "thumbnail-link";
    if (isGridShowing()) {
      loadFullImage(link.firstChild as HTMLImageElement);
    }
  }

  // The size: nginx's text moves to the title (the sort reads it from there), and the cell
  // shows it as formatSize writes it. A folder has "-", which shows as nothing.
  if (size === "-") {
    sizeCell.textContent = "";
  } else {
    sizeCell.title = size;
    sizeCell.textContent = formatSize(parseSize(size));
  }

  // The time: the full time goes to the title (with " UTC", which the sort strips again), and
  // the cell shows it relative to now.
  const modifiedText = modifiedCell.textContent;
  if (modifiedText === "-") {
    modifiedCell.textContent = "";
  } else {
    modifiedCell.title = `${modifiedText} UTC`;
    modifiedCell.textContent = nginxTimeAgo(modifiedText);
  }
}

/**
 * Enhances `row` now, if it is one of the listed rows: view-switch.ts measures the grid's rows on
 * a tile that the chunks may not have reached yet.
 */
export function enhanceRowNow(row: Row) {
  const index = listedRows.indexOf(row);
  if (index >= 0) {
    enhanceRows(index, index + 1);
  }
}

// The first screenful (a grid shows more per screen than a list) is enhanced before the first
// paint, the rest in chunks so that taps and scrolls get in between.
const CHUNK_SIZE = 250;
const FIRST_BATCH_SIZE = 60;

/** Enhances one chunk starting at `start`, then schedules the next one. */
const enhanceRemaining = (start: number) => {
  if (start >= listedRows.length) {
    return;
  }
  enhanceRows(start, Math.min(listedRows.length, start + CHUNK_SIZE));
  setTimeout(enhanceRemaining, 0, start + CHUNK_SIZE);
};

/**
 * Fades a thumbnail in (the class "is-loaded") once it has loaded or failed
 * (parts/listing-grid.css: #list img.file-icon.is-loaded).
 */
function markImageLoaded(event: Event) {
  const target = event.target as Element;
  if (target.localName === "img") {
    target.classList.add("is-loaded");
  }
}

/**
 * Enhances the first rows now and the rest in chunks, and gives the table and its rows their roles.
 */
export function initEnhance() {
  listedRows = [...folderRows()];
  enhanceRows(0, Math.min(listedRows.length, FIRST_BATCH_SIZE));
  setTimeout(enhanceRemaining, 0, FIRST_BATCH_SIZE);

  // Table roles for the parts of the table: the table, its header and body, the header cells, and
  // the parent link's row.
  const table = listingTable();
  for (const element of [table, table.tHead!, table.tBodies[0]]) {
    element.setAttribute("role", element === table ? "table" : "rowgroup");
  }
  for (const cell of table.tHead!.rows[0].cells) {
    cell.setAttribute("role", "columnheader");
  }
  table.tHead!.rows[0].setAttribute("role", "row");
  const parent = parentRow();
  if (parent) {
    for (const element of [parent, ...parent.cells]) {
      element.setAttribute("role", element === parent ? "row" : "cell");
    }
  }

  // load and error do not bubble, so listen while they travel down (the capture phase).
  table.addEventListener("load", markImageLoaded, true);
  table.addEventListener("error", markImageLoaded, true);
}
