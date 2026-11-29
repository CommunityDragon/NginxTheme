// The listing's shared state: the few values that several of the listing modules change, kept in
// one object (listingState) so every change reads as one assignment: listingState.rows = ...
// Values that one module computes once and the others only read are exported as bindings instead
// (see read-rows.ts for the table body, the row names and the folder totals).
import type { Row, SortColumn, SortOrder } from "./types.ts";

/**
 * The listing's shared state. Each field is first set by the init function named in its comment,
 * and initListing (page/listing/listing.ts) calls those in order. isGrid and shownRows start with a
 * value, the rest start out unset.
 */
export const listingState = { isGrid: false, shownRows: null } as {
  /** The table fancyindex writes (#list). Set first, by initListing. */
  table: HTMLTableElement;
  /**
   * The column the rows are sorted by: 'N' (name), 'S' (size) or 'M' (modified). It starts as the
   * one in the URL, or nginx's default (initHeaders), and then follows the last header click
   * (sortBy in sort-rows.ts).
   */
  sortColumn: SortColumn;
  /**
   * The sort order: 'A' (ascending) or 'D' (descending). Set together with sortColumn, by the
   * same code.
   */
  sortOrder: SortOrder;
  /**
   * The rows of this folder (not the parent link), in the order they are shown. They start as
   * nginx listed them (initRead), shrink to this season's patches on the home page (initHome), and
   * are reordered by each sort (arrangeRows in nginx-order.ts).
   */
  rows: Row[];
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
