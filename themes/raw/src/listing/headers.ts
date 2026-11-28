// Sortable headers: links to nginx's own sort (?C=N|S|M&O=A|D), so a new tab, a reload or a shared
// link lists the same; a plain click sorts the rows already here (sort.ts).
import { L } from './state.ts'

/** the query string the page was loaded with (the home page asks whether it names a sort) */
export let q: URLSearchParams

/**
 * Each link's next order, the arrow and aria-sort follow the current sort (L.C, L.O); updated in
 * place, so the header just clicked keeps focus.
 */
export const heads = () => {
  for (const th of L.table.tHead!.rows[0].cells) {
    const on = th.dataset.c === L.C
    ;(th.firstChild as Element).setAttribute(
      'href',
      `?C=${th.dataset.c}&O=${on && L.O === 'A' ? 'D' : 'A'}`,
    )
    th.firstChild!.lastChild!.textContent = on ? (L.O === 'A' ? '↑' : '↓') : ''
    if (on) th.setAttribute('aria-sort', L.O === 'A' ? 'ascending' : 'descending')
    else th.removeAttribute('aria-sort')
  }
}

/** Writes the headers, with the sort the URL names (or nginx's default, by name). */
export function initHeaders() {
  q = new URLSearchParams(location.search)
  L.C = q.get('C') || 'N'
  L.O = q.get('O') || 'A'
  L.table.tHead!.innerHTML = `<tr>${[
    ['N', 'Name'],
    ['S', 'Size'],
    ['M', 'Modified'],
  ]
    .map(([c, t]) => `<th data-c="${c}"><a>${t}<span aria-hidden="true"></span></a></th>`)
    .join('')}</tr>`
  heads()
}
