// The listing's state that more than one of its modules changes, in one object, so each change
// reads as one: L.rows = …. What a module makes once and others only read, it exports as a
// binding its init sets (read.ts: the table's body, the names and the totals, for one).
import type { Row } from './types.ts'

/** The listing's shared state. Each field is set first by the init named, in initListing's order. */
export const L = { grid: false, vis: null } as {
  /** the table fancyindex writes (#list): initListing */
  table: HTMLTableElement
  /**
   * the sort column (N, S, M) and order (A, D): the URL's, or nginx's default (initHeaders), then
   * the last click's (sortBy)
   */
  C: string
  O: string
  /**
   * the rows in this folder (not the parent link), in the order shown: as nginx listed them
   * (initRead), only this season's patches on the home page (initHome), then in each sort's order
   * (arrange.ts)
   */
  rows: Row[]
  /** whether the grid is shown (view.ts); the list until the view first opens */
  grid: boolean
  /** the rows shown, in order (band.ts); null when the filter or the sort has changed them */
  vis: Row[] | null
}
