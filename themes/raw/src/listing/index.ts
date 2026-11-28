// The listing: the table fancyindex writes (#list), enhanced in place. main.ts calls initListing
// once, and initListing sets the pieces up in this order, each in its own module:
//   1. the sortable headers (headers.ts)
//   2. a read of the rows (read.ts)
//   3. the home page's cards, tiles and timeline (home.ts)
//   4. the summary and the parent link (read.ts)
//   5. the order nginx gave, for a listing sorted by size or date (arrange.ts)
//   6. names cut to fit (names.ts)
//   7. row icons, thumbnails and relative dates (enhance.ts: in chunks, so a folder of 10,000
//      entries does not block the page)
//   8. the list or grid view (view.ts)
//   9. marking the rows near the screen (band.ts)
//  10. the filter (filter.ts) and the sort (sort.ts)
// What more than one of them changes is kept in state.ts (listingState).
import { $ } from '../lib/dom.ts'
import { initArrange } from './arrange.ts'
import { initBand } from './band.ts'
import { initEnhance } from './enhance.ts'
import { initFilter } from './filter.ts'
import { initHeaders } from './headers.ts'
import { initHome } from './home.ts'
import { initNames } from './names.ts'
import { initRead, initUp } from './read.ts'
import { initSort } from './sort.ts'
import { listingState } from './state.ts'
import { initView } from './view.ts'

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
