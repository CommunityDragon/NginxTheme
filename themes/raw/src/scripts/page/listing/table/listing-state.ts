// The listing's shared state: the few values that several of the listing modules change, kept in
// one object (listingState) so every change reads as one assignment: listingState.shownRows = ...
// The rows, their names and the folder totals are read-rows.ts's, behind functions.
import type { Row } from "./types.ts";

/**
 * The listing's shared state. Each field is first set by the init function named in its comment,
 * and initListing (page/listing/listing.ts) calls those in order. isGrid and shownRows start with a
 * value, the rest start out unset.
 */
export const listingState = { isGrid: false, shownRows: null } as {
  /** The table fancyindex writes (#list). Set first, by initListing. */
  table: HTMLTableElement;
  /**
   * Whether the grid view is showing (view-switch.ts). It is false, the list, until the view first
   * opens.
   */
  isGrid: boolean;
  /**
   * The rows that are not hidden by the filter, in order (markRowsNearView in rows-near-screen.ts).
   * Null means "not worked out yet": the filter or a sort changed the rows, so it is rebuilt on
   * demand.
   */
  shownRows: Row[] | null;
};
