// The listing's shared state: the few values that several of the listing modules change, kept in
// one object (listingState) so every change reads as one assignment: listingState.rows = ...
// Values that one module computes once and the others only read are exported as bindings instead
// (see read.ts for the table body, the row names and the folder totals).
import type { Row } from './types.ts'

/**
 * The listing's shared state. Each field is first set by the init function named in its comment,
 * and initListing (index.ts) calls those in order. `grid` and `vis` start with a value, the rest
 * start out unset.
 */
export const listingState = { grid: false, vis: null } as {
  /** The table fancyindex writes (#list). Set first, by initListing. */
  table: HTMLTableElement
  /**
   * The column the rows are sorted by: 'N' (name), 'S' (size) or 'M' (modified). It starts as the
   * one in the URL, or nginx's default (initHeaders), and then follows the last header click
   * (sortBy in sort.ts).
   */
  C: string
  /**
   * The sort order: 'A' (ascending) or 'D' (descending). Set together with C, by the same code.
   */
  O: string
  /**
   * The rows of this folder (not the parent link), in the order they are shown. They start as
   * nginx listed them (initRead), shrink to this season's patches on the home page (initHome), and
   * are reordered by each sort (arrangeRows in arrange.ts).
   */
  rows: Row[]
  /** Whether the grid view is showing (view.ts). It is false, the list, until the view first opens. */
  grid: boolean
  /**
   * The rows that are not hidden by the filter, in order (markRowsNearView in band.ts). Null
   * means "not worked out yet": the filter or a sort changed the rows, so it is rebuilt on demand.
   */
  vis: Row[] | null
}
