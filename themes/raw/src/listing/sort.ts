// Sorting: the rows already here (arrange.ts), so nothing reloads and the page stays where it is.
// The URL and the links that carry the sort (parent, folders) follow, so a reload or a shared
// link lists the same.
import { pathSegments } from '../lib/context.ts'
import { arrange, keys } from './arrange.ts'
import { soon } from './band.ts'
import { heads } from './headers.ts'
import { up } from './read.ts'
import { L } from './state.ts'

const sortBy = (c: string, o: string) => {
  arrange(c, o)
  L.vis = null
  soon()
  L.C = c
  L.O = o
  heads()
  const u = new URLSearchParams(location.search)
  u.set('C', c)
  u.set('O', o)
  history.replaceState(history.state, '', `?${u}${location.hash}`)
  const keep = `?C=${c}&O=${o}`
  if (up) up.cells[0].firstChild.setAttribute('href', `../${keep}`)
  for (const r of L.rows) {
    const a = r.cells[0].firstChild
    if (keys.get(r)![0]) a.setAttribute('href', a.getAttribute('href')!.replace(/\?.*$/, '') + keep)
  }
}

/** Sorts on a plain click of a header (a new tab, or any key held, follows the link to nginx's sort). */
export function initSort() {
  L.table.tHead!.onclick = e => {
    const a = (e.target as Element).closest('a')
    if (!a || !pathSegments.length || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return
    e.preventDefault()
    const c = (a.parentNode as HTMLElement).dataset.c!
    sortBy(c, c === L.C && L.O === 'A' ? 'D' : 'A')
  }
}
