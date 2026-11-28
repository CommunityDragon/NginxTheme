// Keeps the rows near the screen laid out. Rows far off screen are skipped by the browser
// (content-visibility), and both engines decide late which rows are near enough to draw: Chrome
// only after it has painted a frame, Safari with no margin at all. So rows that a scroll, a view
// switch, a sort or a filter brought on screen used to paint empty for a frame.
//
// The fix is to mark the rows within one screen of the view with the class "is-near-view" (always laid out,
// see styles/listing/grid.css). Which rows those are is worked out from their positions:
// - when the page scrolls, before the next frame is laid out;
// - after a view switch, sort or filter, once the page has been laid out but before it is
//   painted. For that, the code nudges the size of a small hidden marker element, and a
//   ResizeObserver on the marker runs at that point. Asking for positions in the event handler
//   instead made the browser lay everything out early, and Safari then did it twice.
//
// Only the rows that join or leave the band change class, so the rows that stay are not restyled.
// Called by initListing (index.ts), after initView.
import { pagePath } from '../lib/context.ts'
import { listingState } from './state.ts'
import type { Row } from './types.ts'
import { showView, viewSwitch } from './view.ts'

/** The rows that currently carry the class "is-near-view". */
let rowsNearView = new Set<Row>()

/** The hidden marker element whose resize triggers markRowsNearView after layout. Set by initBand. */
let layoutMarker: HTMLElement

/**
 * Marks the rows within one screen of the view with the class "is-near-view", and unmarks the ones that
 * left. Only the rows that join or leave the band are touched.
 */
export const markRowsNearView = () => {
  // the rows the filter leaves showing, rebuilt if a filter or sort cleared the list
  const shownRows = (listingState.vis ||= listingState.rows.filter(row => !row.hidden))
  const rowsNowNear = new Set<Row>()
  const viewportHeight = innerHeight

  // Binary search for the first shown row that is less than one screen above the top of the view.
  let low = 0
  let high = shownRows.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (shownRows[middle].getBoundingClientRect().bottom < -viewportHeight) low = middle + 1
    else high = middle
  }

  // From there, take rows until one starts more than one screen below the bottom of the view.
  for (
    let i = low;
    i < shownRows.length && shownRows[i].getBoundingClientRect().top < 2 * viewportHeight;
    i++
  )
    rowsNowNear.add(shownRows[i])

  for (const row of rowsNearView) if (!rowsNowNear.has(row)) row.classList.remove('is-near-view')
  for (const row of rowsNowNear) if (!rowsNearView.has(row)) row.classList.add('is-near-view')
  rowsNearView = rowsNowNear
}

/**
 * Asks for the rows to be marked again once the page has been laid out after a change, before it
 * is painted. It resizes the marker, which makes its ResizeObserver (see initBand) run then.
 */
export const markRowsAfterLayout = () =>
  (layoutMarker.style.width = layoutMarker.style.width === '1px' ? '2px' : '1px')

/**
 * Places the marker, marks the rows on scroll and resize, and handles the clicks on the
 * list / grid switch (#listing-view-switch).
 */
export function initBand() {
  layoutMarker = document.createElement('i')
  layoutMarker.style.cssText =
    'position:absolute;top:0;left:0;width:1px;height:1px;visibility:hidden;pointer-events:none'
  listingState.table.after(layoutMarker)

  // This must run after initView, so that the grid's rows already have their height by then.
  new ResizeObserver(() => markRowsNearView()).observe(layoutMarker)
  addEventListener('scroll', markRowsNearView, { passive: true })
  addEventListener('resize', markRowsAfterLayout)

  viewSwitch.onclick = event => {
    const viewName = (event.target as Element).closest('button')?.dataset.v
    if (!viewName) return

    // Remember the choice for this folder for the rest of the session (read again by initView).
    sessionStorage[`v:${pagePath}`] = viewName

    // No row keeps a size from the other view (the styles in styles/listing/ give list rows a
    // height of their own and grid rows a fixed track), so the rows on screen after the switch
    // are the right ones at once.
    showView(viewName)
    markRowsAfterLayout()
  }
}
