// The filter box (#listing-filter-input): hides the rows whose names do not contain what is typed,
// on the next animation frame. Escape clears the box (and a second Escape leaves it); Enter opens
// the first row that is still shown. Called by initListing (page/listing/listing.ts).
import { $ } from "../../../shared/dom.ts";
import { plural } from "../../../shared/text.ts";
import { listingState } from "./listing-state.ts";
import { folderSummary, parentRow, rowNames, summaryElement } from "./read-rows.ts";
import { markRowsAfterLayout } from "./rows-near-screen.ts";
import { measureTileHeight } from "./view-switch.ts";

/**
 * Wires up the filter box: it hides the rows whose names do not contain the typed text, shows how
 * many rows are left in the summary (#listing-count), and shows the "nothing matches" message
 * (#listing-no-matches) when none are.
 */
export function initFilter() {
  const filterInput = $<HTMLInputElement>("#listing-filter-input");
  const noMatchesMessage = $("#listing-no-matches");
  let pendingFrame = 0;
  let lastFilter = "";

  filterInput.oninput = () => {
    // Several keystrokes in one frame are applied once.
    cancelAnimationFrame(pendingFrame);
    pendingFrame = requestAnimationFrame(() => {
      const filter = filterInput.value.trim().toLowerCase();
      if (filter === lastFilter) return;
      lastFilter = filter;

      let shownCount = 0;
      // A keystroke that shows the same rows as before changes nothing, so the rows stay where
      // they are, already laid out.
      let rowsChanged = false;
      for (let i = 0; i < listingState.rows.length; i++) {
        const hide = !!filter && !rowNames[i].includes(filter);
        if (listingState.rows[i].hidden !== hide) {
          listingState.rows[i].hidden = hide;
          rowsChanged = true;
        }
        if (!hide) shownCount++;
      }
      // The parent link is hidden for as long as a filter is active.
      if (parentRow && parentRow.hidden !== !!filter) {
        parentRow.hidden = !!filter;
        rowsChanged = true;
      }

      // The tile that sets the grid's row height may have been filtered out.
      measureTileHeight();
      // The cached list of shown rows is out of date, and the rows near the view need marking
      // again.
      if (rowsChanged) {
        listingState.shownRows = null;
        markRowsAfterLayout();
      }

      noMatchesMessage.hidden = shownCount > 0 || !listingState.rows.length;
      summaryElement.textContent = filter
        ? `${shownCount.toLocaleString()} of ${plural(listingState.rows.length, "item")}`
        : folderSummary;
    });
  };

  filterInput.onkeydown = (event) => {
    if (event.key === "Escape" && filterInput.value) {
      // Clear the filter, and keep other Escape handlers from also reacting to this key press.
      event.stopPropagation();
      filterInput.value = "";
      const applyFilter = filterInput.oninput as () => void;
      applyFilter();
    } else if (event.key === "Escape") filterInput.blur();
    else if (event.key === "Enter") {
      const firstShownRow = listingState.rows.find((row) => !row.hidden);
      if (firstShownRow) location.href = firstShownRow.cells[0].firstChild.href;
    }
  };
}
