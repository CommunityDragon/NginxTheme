// The listing's shared state: the few values that several of the listing modules change, kept in
// one object (listingState) so every change reads as one assignment: listingState.isGrid = ...
// The rows, their names and the folder totals are read-rows.ts's, behind functions.

/**
 * The listing's shared state. Each field is first set by the init function named in its comment,
 * and initListing (page/listing/listing.ts) calls those in order. isGrid starts out false, table
 * unset.
 */
export const listingState = { isGrid: false } as {
  /** The table fancyindex writes (#list). Set first, by initListing. */
  table: HTMLTableElement;
  /**
   * Whether the grid view is showing (view-switch.ts). It is false, the list, until the view first
   * opens.
   */
  isGrid: boolean;
};
