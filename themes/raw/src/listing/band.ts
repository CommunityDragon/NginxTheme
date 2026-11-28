// Rows off screen are skipped (content-visibility), and both engines decide which are near the
// screen late: Chrome after it has painted a frame, Safari with no margin at all. So rows that a
// scroll, a switch, a sort or a filter brought on screen painted empty for a frame. The rows within
// a screen of the view are always laid out (.rv, styles/listing/grid.css), found by position:
// when the page scrolls, before that frame is laid out, and after a switch, sort or filter once
// it has been laid out, before it is painted (an observer of a marker that the change nudges
// runs then; asking for positions in the handler made the browser lay everything out early, and
// Safari then did it twice). Only the rows that join or leave the band change class, so the
// ones that stay are not restyled.
import { pagePath } from '../lib/context.ts'
import { L } from './state.ts'
import type { Row } from './types.ts'
import { view, vw } from './view.ts'

let near = new Set<Row>()
let tick: HTMLElement

/** Marks the rows within a screen of the view (.rv). */
export const band = () => {
  const vis = (L.vis ||= L.rows.filter(r => !r.hidden))
  const next = new Set<Row>()
  const h = innerHeight
  let lo = 0
  let hi = vis.length
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (vis[m].getBoundingClientRect().bottom < -h) lo = m + 1
    else hi = m
  }
  for (let i = lo; i < vis.length && vis[i].getBoundingClientRect().top < 2 * h; i++)
    next.add(vis[i])
  for (const r of near) if (!next.has(r)) r.classList.remove('rv')
  for (const r of next) if (!near.has(r)) r.classList.add('rv')
  near = next
}

/** Marks them again once the page has been laid out after a change, before it is painted. */
export const soon = () => (tick.style.width = tick.style.width === '1px' ? '2px' : '1px')

/** Places the marker and marks the rows on scroll, resize and a switch of the view (#vw). */
export function initBand() {
  tick = document.createElement('i')
  tick.style.cssText =
    'position:absolute;top:0;left:0;width:1px;height:1px;visibility:hidden;pointer-events:none'
  L.table.after(tick)
  new ResizeObserver(() => band()).observe(tick) // after tall (view.ts): the grid's rows have their height by then
  addEventListener('scroll', band, { passive: true })
  addEventListener('resize', soon)
  vw.onclick = e => {
    const v = (e.target as Element).closest('button')?.dataset.v
    if (!v) return
    sessionStorage[`v:${pagePath}`] = v
    // no row keeps a size from the other view (styles/listing/: list rows have a height of their
    // own, grid rows a fixed track), so the rows on screen after the switch are the right ones at
    // once
    view(v)
    soon()
  }
}
