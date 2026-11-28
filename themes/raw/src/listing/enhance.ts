// Rows: icon + label, relative date. The first screenful before the first paint, the rest in short
// chunks, so a folder of 10k entries does not block and taps and scrolls get in between. Each row
// also gets its table roles: the list lays rows out as grids (styles/listing/table.css), which
// may drop them.
import { iconHtml, nameHtml, THUMBNAIL_FILE } from '../lib/icons.ts'
import { pagePath } from '../lib/context.ts'
import { parseSize, formatSize, nginxTimeAgo } from '../lib/format.ts'
import { fitNames } from './names.ts'
import { up } from './read.ts'
import { L } from './state.ts'
import type { Row } from './types.ts'

/** the rows in the order nginx listed them (a sort may reorder rows while chunks are still to come) */
export let todo: Row[]

/**
 * A grid shows a small image at full size (icons.ts data-f); a thumbnail already in stays (.ld)
 * until the full image replaces it.
 */
export const big = (img: HTMLImageElement) => {
  if (!img.dataset.f) return
  img.src = img.dataset.f
  img.classList.add('f')
  img.removeAttribute('data-f')
}

/** Enhances the rows todo[from] to todo[to - 1], skipping those done already. */
export const enhance = (from: number, to: number) => {
  for (let i = from; i < to; i++) {
    const tr = todo[i]
    if (tr.hasAttribute('role')) continue // made early, to be measured (view.ts)
    const [n, s, d] = tr.cells
    tr.setAttribute('role', 'row')
    n.setAttribute('role', 'cell')
    s.setAttribute('role', 'cell')
    d.setAttribute('role', 'cell')
    const a = n.firstChild
    const name = a.textContent
    const size = s.textContent
    a.innerHTML =
      iconHtml(name, pagePath + a.getAttribute('href'), parseSize(size) < 300 * 1024) +
      nameHtml(name)
    if ((a.lastChild as Element).className === 'lb') fitNames.observe(n)
    // a thumbnail's tile shows its empty square until the image is in
    // (styles/listing/grid.css: a.tn::before)
    if (THUMBNAIL_FILE.test(name)) {
      a.className = 'tn'
      if (L.grid) big(a.firstChild as HTMLImageElement)
    }
    if (size === '-') s.textContent = ''
    else (s.title = size), (s.textContent = formatSize(parseSize(size)))
    const t = d.textContent
    if (t === '-') d.textContent = ''
    else {
      d.title = `${t} UTC`
      d.textContent = nginxTimeAgo(t)
    }
  }
}

// the first screenful (a grid shows more per screen) before the first paint, the rest in short
// chunks so taps and scrolls get in between
const STEP = 250
const FIRST = 60
const rest = (i: number) => {
  if (i >= todo.length) return
  enhance(i, Math.min(todo.length, i + STEP))
  setTimeout(rest, 0, i + STEP)
}
// thumbnails fade in once loaded (styles/listing/grid.css: #list img.ic.ld)
const loaded = (e: Event) =>
  (e.target as Element).localName === 'img' && (e.target as Element).classList.add('ld')

/** Enhances the first rows now and the rest in chunks, and gives the table its roles. */
export function initEnhance() {
  todo = [...L.rows]
  enhance(0, Math.min(todo.length, FIRST))
  setTimeout(rest, 0, FIRST)
  const table = L.table
  for (const el of [table, table.tHead!, table.tBodies[0]])
    el.setAttribute('role', el === table ? 'table' : 'rowgroup')
  for (const el of table.tHead!.rows[0].cells) el.setAttribute('role', 'columnheader')
  table.tHead!.rows[0].setAttribute('role', 'row')
  if (up) for (const el of [up, ...up.cells]) el.setAttribute('role', el === up ? 'row' : 'cell')
  table.addEventListener('load', loaded, true)
  table.addEventListener('error', loaded, true)
}
