// The listing's table, and whether the grid view is showing: the two values that most of the table
// modules read. Other files read them through listingTable() and isGridShowing(); initListing
// (page/listing/listing.ts) sets the table first (bindTable()), and view-switch.ts says which view
// shows (setGridShowing()). Every other value has one module of its own, which the others read
// through functions: the rows, their names and the folder totals are read-rows.ts's, the sort is
// sort-headers.ts's, the shown rows rows-near-screen.ts's.

/** The table fancyindex writes (#list). Set first, by initListing. */
let table: HTMLTableElement;

/** Whether the grid view is showing. It is false, the list, until the view first opens. */
let isGrid = false;

/** The table fancyindex writes (#list). */
export const listingTable = () => table;

/** Whether the grid view is showing (view-switch.ts). */
export const isGridShowing = () => isGrid;

/** Makes `listing` the listing's table. initListing calls it before any other init function. */
export function bindTable(listing: HTMLTableElement) {
  table = listing;
}

/** Notes whether the grid view is showing; view-switch.ts calls it whenever the view changes. */
export function setGridShowing(showing: boolean) {
  isGrid = showing;
}
