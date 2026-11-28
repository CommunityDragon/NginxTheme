// The sortable column headers. Each header is a link to nginx's own sort (?C=N|S|M&O=A|D), so a
// new tab, a reload or a shared link lists the same order. A plain click sorts the rows that are
// already on the page instead (see sort.ts). Called by initListing (index.ts) first of all.
import { listingState } from './state.ts'

/**
 * The query string the page was loaded with. The home page checks it for a sort (initHome), and
 * initHeaders reads the starting sort from it. Set by initHeaders.
 */
export let pageQuery: URLSearchParams

/**
 * Brings the headers in line with the current sort (listingState.C and listingState.O): every
 * link points at the order a click would switch to, the arrow shows on the sorted column, and
 * aria-sort tells assistive technology. It updates the existing elements in place, so the header
 * that was just clicked keeps keyboard focus.
 */
export const updateHeaders = () => {
  for (const headerCell of listingState.table.tHead!.rows[0].cells) {
    const isSorted = headerCell.dataset.c === listingState.C

    // A click on the sorted column reverses it; a click on any other column starts ascending.
    ;(headerCell.firstChild as Element).setAttribute(
      'href',
      `?C=${headerCell.dataset.c}&O=${isSorted && listingState.O === 'A' ? 'D' : 'A'}`,
    )

    // The arrow lives in the link's trailing <span>.
    headerCell.firstChild!.lastChild!.textContent = isSorted
      ? listingState.O === 'A'
        ? '↑'
        : '↓'
      : ''
    if (isSorted)
      headerCell.setAttribute('aria-sort', listingState.O === 'A' ? 'ascending' : 'descending')
    else headerCell.removeAttribute('aria-sort')
  }
}

/** Writes the header row, with the sort the URL names (or nginx's default: by name, ascending). */
export function initHeaders() {
  pageQuery = new URLSearchParams(location.search)
  listingState.C = pageQuery.get('C') || 'N'
  listingState.O = pageQuery.get('O') || 'A'

  // One header per column: [sort column letter, label]. The empty span holds the sort arrow.
  listingState.table.tHead!.innerHTML = `<tr>${[
    ['N', 'Name'],
    ['S', 'Size'],
    ['M', 'Modified'],
  ]
    .map(
      ([column, label]) =>
        `<th data-c="${column}"><a>${label}<span aria-hidden="true"></span></a></th>`,
    )
    .join('')}</tr>`
  updateHeaders()
}
