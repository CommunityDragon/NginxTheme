// The listing: the table fancyindex writes (#list), enhanced in place. page/page.ts calls
// initListing once, and initListing sets the pieces up in this order, each in its own module under
// table/ (the home page's in home/):
//   1. the sortable headers (table/headers.ts)
//   2. a read of the rows (table/read.ts)
//   3. the home page's cards, tiles and timeline (page/listing/home/home.ts)
//   4. the summary and the parent link (table/read.ts)
//   5. the order nginx gave, for a listing sorted by size or date (table/arrange.ts)
//   6. names cut to fit (table/names.ts)
//   7. row icons, thumbnails and relative dates (table/enhance.ts: in chunks, so a folder of
//      10,000 entries does not block the page)
//   8. the list or grid view (table/view.ts)
//   9. marking the rows near the screen (table/band.ts)
//  10. the filter (table/filter.ts) and the sort (table/sort.ts)
// What more than one of them changes is kept in table/state.ts (listingState).
import { $ } from '../../shared/dom.ts'
import { initArrange } from './table/nginx-order.ts'
import { initBand } from './table/rows-near-screen.ts'
import { initEnhance } from './table/row-details.ts'
import { initFilter } from './table/filter-box.ts'
import { initHeaders } from './table/sort-headers.ts'
import { initHome } from './home/home.ts'
import { initNames } from './table/name-fit.ts'
import { initRead, initUp } from './table/read-rows.ts'
import { initSort } from './table/sort-rows.ts'
import { listingState } from './table/listing-state.ts'
import { initView } from './table/view-switch.ts'

/**
 * Enhances the listing, where the page has one (the #list table).
 *
 * @param h1 the crumbs' heading (from initCrumbs), which the home page retitles
 * @returns `table`, the listing's table (null when the page has none), and `count`, the number of
 *   rows in this folder (not counting the parent link), for the page description (initSeo)
 */
export function initListing(h1: HTMLElement) {
  let count = 0
  const table = $('#list') as HTMLTableElement | null
  if (table) {
    listingState.table = table
    initHeaders()
    count = initRead()
    initHome(h1)
    initUp()
    initArrange()
    initNames()
    initEnhance()
    initView()
    initBand()
    initFilter()
    initSort()
  }
  return { table, count }
}
