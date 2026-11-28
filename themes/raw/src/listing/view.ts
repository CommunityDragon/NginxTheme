// List / grid. Image-heavy folders open as a grid; a choice sticks per folder for the session
// (band.ts saves it, as it handles the switch's clicks).
import { $ } from '../lib/dom.ts'
import { pagePath, pathSegments } from '../lib/context.ts'
import { big, enhance, todo } from './enhance.ts'
import { files, images, tb } from './read.ts'
import { L } from './state.ts'
import type { Row } from './types.ts'

/** the list / grid switch (#vw) */
export let vw: HTMLElement
const full = () => {
  for (const img of L.table.querySelectorAll<HTMLImageElement>('img[data-f]')) big(img)
}
// Tiles off screen are not laid out (styles/listing/grid.css: content-visibility), and the
// grid's rows are not sized from them: all take the height of one tile that is always laid out
// (.ms), which reports it whenever it changes. That is the first file the filter shows (a
// folder's tile is shorter), or the first folder where it shows none; it is made now if the
// chunks (enhance.ts) have not reached it.
let measured: Row | null = null
let tall: ResizeObserver
const th = (h: number) => h && tb.style.setProperty('--th', `${Math.round(h * 100) / 100}px`)

/** Picks the tile that gives the grid's rows their height, again after the filter. */
export const measure = () => {
  const r =
    (L.grid &&
      pathSegments.length &&
      (L.rows.find(
        r => !r.hidden && !/\/(\?|$)/.test(r.cells[0].firstChild.getAttribute('href')!),
      ) ||
        L.rows.find(r => !r.hidden))) ||
    null
  if (r === measured) return
  tall.disconnect()
  measured?.classList.remove('ms')
  measured = r
  if (!r) return
  if (!r.hasAttribute('role') && todo.includes(r)) enhance(todo.indexOf(r), todo.indexOf(r) + 1)
  r.classList.add('ms')
  tall.observe(r)
}

/** Shows the list (v = 'l') or the grid ('g'). */
export const view = (v: string) => {
  L.grid = v === 'g'
  L.table.classList.toggle('g', L.grid)
  for (const b of vw.children as HTMLCollectionOf<HTMLElement>)
    b.classList.toggle('on', b.dataset.v === v), b.setAttribute('aria-pressed', b.dataset.v === v)
  measure()
  if (L.grid) full()
}

// The observer first reports after a layout with the rows at a guessed height, and Chrome counts
// their move to the right one as a layout shift, though only the second is painted: measured now,
// the first layout already has them right.
const now = () => {
  if (!measured) return
  const cs = getComputedStyle(measured) // its content box, as the observer gives it
  th(
    parseFloat(cs.height) -
      (cs.boxSizing === 'border-box'
        ? parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
        : 0),
  )
}

/** Opens the folder in its view: the one chosen this session, or the grid if most files are images. */
export function initView() {
  vw = $('#vw')
  tall = new ResizeObserver(([e]) => th(e.contentBoxSize?.[0]?.blockSize ?? e.contentRect.height))
  // Home is always tiles (no filter or view toggle there, see .home #tools in styles/home.css).
  view(
    !pathSegments.length
      ? 'g'
      : sessionStorage[`v:${pagePath}`] || (images >= 8 && images >= files * 0.6 ? 'g' : 'l'),
  )
  now()
}
