// The filter box (#listing-filter-input): hides the rows whose names do not contain what is typed,
// on the next animation frame. Escape clears the box (and a second Escape leaves it); Enter opens
// the first row that is still shown. Called by initListing (page/listing/listing.ts).
import { $ } from "../../../shared/dom.ts";
import { plural } from "../../../shared/text.ts";
import { listingState } from "./listing-state.ts";
import { folderSummary, parentRow, rowNames, summaryElement } from "./read-rows.ts";
import { markRowsAfterLayout } from "./rows-near-screen.ts";
import { measureTileHeight } from "./view-switch.ts";

/** The filter box (#listing-filter-input). */
let filterInput: HTMLInputElement;
/** The "nothing matches" message (#listing-no-matches). */
let noMatchesMessage: HTMLElement;
/** The frame the filter is applied on (see scheduleFilter). */
let pendingFrame = 0;
/** The filter applied last, trimmed and lowercased. */
let lastFilter = "";

/**
 * Wires up the filter box: it hides the rows whose names do not contain the typed text, shows how
 * many rows are left in the summary (#listing-count), and shows the "nothing matches" message
 * (#listing-no-matches) when none are.
 */
export function initFilter() {
  filterInput = $<HTMLInputElement>("#listing-filter-input");
  noMatchesMessage = $("#listing-no-matches");
  filterInput.oninput = scheduleFilter;
  filterInput.onkeydown = onFilterKey;
}

/** Applies the filter on the next frame. Several keystrokes in one frame are applied once. */
function scheduleFilter() {
  cancelAnimationFrame(pendingFrame);
  pendingFrame = requestAnimationFrame(applyFilter);
}

/** Hides the rows that do not match the filter and updates the count, unless it is unchanged. */
function applyFilter() {
  const filter = filterInput.value.trim().toLowerCase();
  if (filter === lastFilter) return;
  lastFilter = filter;

  const { shownCount, rowsChanged } = hideUnmatchedRows(filter);
  // The tile that sets the grid's row height may have been filtered out.
  measureTileHeight();
  // The cached list of shown rows is out of date, and the rows near the view need marking again.
  if (rowsChanged) {
    listingState.shownRows = null;
    markRowsAfterLayout();
  }
  showCount(filter, shownCount);
}

/**
 * Hides each row whose name does not hold `filter`, and the parent link for as long as a filter
 * is active. Gives how many rows are shown, and whether any row was hidden or shown: a keystroke
 * that shows the same rows as before changes nothing, so the rows stay where they are, already
 * laid out.
 */
function hideUnmatchedRows(filter: string) {
  const isFiltering = filter !== "";
  let shownCount = 0;
  let rowsChanged = false;
  listingState.rows.forEach((row, index) => {
    const hide = isFiltering && !rowNames[index].includes(filter);
    if (row.hidden !== hide) {
      row.hidden = hide;
      rowsChanged = true;
    }
    if (!hide) shownCount++;
  });
  if (parentRow && parentRow.hidden !== isFiltering) {
    parentRow.hidden = isFiltering;
    rowsChanged = true;
  }
  return { shownCount, rowsChanged };
}

/** Shows how many rows are left in the summary, or the "nothing matches" message for none. */
function showCount(filter: string, shownCount: number) {
  noMatchesMessage.hidden = shownCount > 0 || !listingState.rows.length;
  summaryElement.textContent = filter
    ? `${shownCount.toLocaleString()} of ${plural(listingState.rows.length, "item")}`
    : folderSummary;
}

/** Escape clears the box, and a second Escape leaves it. Enter opens the first row still shown. */
function onFilterKey(event: KeyboardEvent) {
  if (event.key === "Escape" && filterInput.value) {
    // Clear the filter, and keep other Escape handlers from also reacting to this key press.
    event.stopPropagation();
    filterInput.value = "";
    scheduleFilter();
  } else if (event.key === "Escape") {
    filterInput.blur();
  } else if (event.key === "Enter") {
    const firstShownRow = listingState.rows.find((row) => !row.hidden);
    if (firstShownRow) location.href = firstShownRow.cells[0].firstChild.href;
  }
}
