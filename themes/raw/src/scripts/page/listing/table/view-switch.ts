// The list / grid view. Folders where most files are images open as a grid, and a choice made with
// the switch (#listing-view-switch) sticks per folder for the rest of the session. This module also
// gives the grid's rows their height. Called by initListing (page/listing/listing.ts); the filter
// calls into it.
import { $ } from "../../../shared/dom.ts";
import { pagePath, pathSegments } from "../../../shared/page.ts";
import { listingState } from "./listing-state.ts";
import { fileCount, folderRows, imageCount, tableBody } from "./read-rows.ts";
import { enhanceRows, listedRows, loadFullImage } from "./row-details.ts";
import { markRowsAfterLayout } from "./rows-near-screen.ts";
import type { ListingView, Row } from "./types.ts";

/** The list / grid switch (#listing-view-switch). Set by initView. */
export let viewSwitch: HTMLElement;

/** Makes every thumbnail that has a full-size image show it (the grid view does this). */
const loadAllFullImages = () => {
  for (const image of listingState.table.querySelectorAll<HTMLImageElement>("img[data-full-src]"))
    loadFullImage(image);
};

// Tiles off screen are not laid out (parts/listing-grid.css: content-visibility), so the grid's
// rows cannot be sized from them. Instead, all rows take the height of one tile that is always laid
// out (it carries the class "is-measured-row") and that reports its height whenever it changes.
// That tile is the first file the filter shows (a folder's tile is shorter), or the first folder
// when it shows no file. It is enhanced right away if the chunks (row-details.ts) have not reached
// it yet.

/** The row that is the measuring tile at the moment, if any. */
let measuredRow: Row | null = null;

/** Reports the measuring tile's content height, which is the grid's row height. Set by initView. */
let tileHeightObserver: ResizeObserver;

/**
 * Sets the grid's row height (the CSS variable --tile-height on the table body), rounded to two
 * decimals.
 * A height of 0 is ignored.
 */
const setTileHeight = (height: number) => {
  if (!height) return;
  tableBody().style.setProperty("--tile-height", `${Math.round(height * 100) / 100}px`);
};

/**
 * Picks the tile that gives the grid's rows their height. It runs when the view changes and again
 * after each filter, since the filter may hide the tile that was in use.
 */
export const measureTileHeight = () => {
  // Only the grid needs a measuring tile, and not on the home page (there are only tiles there).
  let tileRow: Row | null = null;
  if (listingState.isGrid && pathSegments.length) {
    // Prefer a shown file (a folder's link ends in "/", possibly followed by a query); a shown
    // folder will do when there is no file.
    const isFolderRow = (row: Row) =>
      /\/(\?|$)/.test(row.cells[0].firstChild.getAttribute("href")!);
    tileRow =
      folderRows().find((row) => !row.hidden && !isFolderRow(row)) ||
      folderRows().find((row) => !row.hidden) ||
      null;
  }
  if (tileRow === measuredRow) return;

  tileHeightObserver.disconnect();
  measuredRow?.classList.remove("is-measured-row");
  measuredRow = tileRow;
  if (!tileRow) return;

  // enhance it now if it has not been yet, or it would be measured as a bare table row
  if (!tileRow.hasAttribute("role") && listedRows.includes(tileRow))
    enhanceRows(listedRows.indexOf(tileRow), listedRows.indexOf(tileRow) + 1);
  tileRow.classList.add("is-measured-row");
  tileHeightObserver.observe(tileRow);
};

/** Shows the list or the grid. */
export const showView = (viewName: ListingView) => {
  listingState.isGrid = viewName === "grid";
  listingState.table.classList.toggle("is-grid", listingState.isGrid);

  // highlight the switch's active button
  for (const button of viewSwitch.children as HTMLCollectionOf<HTMLElement>) {
    const isActive = button.dataset.view === viewName;
    button.classList.toggle("is-selected", isActive);
    button.setAttribute("aria-pressed", isActive);
  }

  measureTileHeight();
  if (listingState.isGrid) loadAllFullImages();
};

// The observer first reports after a layout in which the rows still have a guessed height, and
// Chrome counts their move to the right height as a layout shift, though only the second layout
// is painted. Measuring once right away means the first layout already has the right height.
const measureNow = () => {
  if (!measuredRow) return;
  // the content box, which is what the observer reports as well
  const style = getComputedStyle(measuredRow);
  setTileHeight(
    parseFloat(style.height) -
      (style.boxSizing === "border-box"
        ? parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
        : 0),
  );
};

/**
 * Opens the folder in its view: the one chosen earlier this session, or else the grid if most of
 * the files are images, or else the list. Then handles the clicks on the switch.
 */
export function initView() {
  viewSwitch = $("#listing-view-switch");
  tileHeightObserver = new ResizeObserver(([entry]) =>
    setTileHeight(entry.contentBoxSize?.[0]?.blockSize ?? entry.contentRect.height),
  );

  // The home page is always tiles (it has no filter or view switch, see .is-home-page #listing-tools in
  // pages/home.css). Otherwise: the choice made earlier this session, or the grid when
  // there are at least 8 images and they make up at least 60% of the files.
  const savedView = sessionStorage[`v:${pagePath}`];
  const isMostlyImages = imageCount() >= 8 && imageCount() >= fileCount() * 0.6;
  let viewName: ListingView = isMostlyImages ? "grid" : "list";
  if (!pathSegments.length) viewName = "grid";
  else if (savedView === "list" || savedView === "grid") viewName = savedView;
  showView(viewName);
  measureNow();

  viewSwitch.onclick = (event) => {
    const viewName = (event.target as Element).closest("button")?.dataset.view as
      | ListingView
      | undefined;
    if (!viewName) return;

    // Remember the choice for this folder for the rest of the session (read above, on the next
    // page).
    sessionStorage[`v:${pagePath}`] = viewName;

    // No row keeps a size from the other view (parts/listing-table.css and parts/listing-grid.css
    // give list rows a height of their own and grid rows a fixed track), so the rows near the
    // screen can be marked as soon as the page is laid out (rows-near-screen.ts).
    showView(viewName);
    markRowsAfterLayout();
  };
}
