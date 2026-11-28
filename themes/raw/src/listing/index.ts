// The listing: the table fancyindex writes (#list), enhanced in place. initListing sets it up in
// this order: the sortable headers (headers.ts), the read of the rows (read.ts), the home page's
// cards, tiles and timeline (home.ts), the summary and the parent link (read.ts), the order nginx
// gave (arrange.ts), names cut to fit (names.ts), row icons, thumbnails and relative dates
// (enhance.ts: in chunks, so a folder of 10k entries does not block), list or grid view (view.ts),
// the rows near the screen (band.ts), the filter (filter.ts) and the sort (sort.ts). What more
// than one of them changes is in state.ts (L).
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
import { L } from './state.ts'
import { initView } from './view.ts'

/**
 * Enhances the listing, where there is one; h1 is the crumbs' (initCrumbs), which the home page
 * retitles. Gives the table (null when there is none) and count, the rows in this folder (not the
 * parent link), for the page description.
 */
export function initListing(h1: HTMLElement) {
  // rows in this folder (not the parent link), for the page description
  let count = 0
  const table = $('#list') as HTMLTableElement | null
  if (table) {
    L.table = table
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
