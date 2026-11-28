// The rows as fancyindex wrote them, read once: the parent link set apart (.up), the names for the
// filter and the totals for the folder's summary (#ct).
import { THUMBNAIL_FILE } from '../lib/icons.ts'
import { $ } from '../lib/dom.ts'
import { plural } from '../lib/text.ts'
import { parseSize, formatSize } from '../lib/format.ts'
import { L } from './state.ts'
import type { Row } from './types.ts'

/** the table's body, which holds the rows */
export let tb: HTMLTableSectionElement
/** each row's name in lower case, in the order of L.rows (the home page and arrange keep it so) */
export let names: string[]
/** how many files there are, and how many of them are images (THUMB), for the first view */
export let files: number
export let images: number
/** the folder's summary ("3 folders · 12 files · 4.1 MiB"), and where it shows (#ct) */
export let summary: string
export let ct: HTMLElement
/** the parent link's row, where there is one (initUp) */
export let up: Row | null

/** Reads the rows (L.rows); gives how many there are in this folder, not counting the parent link. */
export function initRead() {
  tb = L.table.tBodies[0]
  L.rows = [...tb.rows] as Row[]
  // the parent link carries the sort too ("../?C=S&O=D"), and nginx always lists it first
  if (/^\.\.\/(\?|$)/.test(L.rows[0]?.cells[0].firstChild.getAttribute('href') || ''))
    L.rows.shift()!.className = 'up'

  // One cheap read pass: names for the filter, totals for the count.
  names = []
  let dirs = 0
  let total = 0
  images = 0
  for (const tr of L.rows) {
    const name = tr.cells[0].firstChild.textContent
    names.push(name.toLowerCase())
    if (name.endsWith('/')) dirs++
    else {
      total += parseSize(tr.cells[1].textContent)
      if (THUMBNAIL_FILE.test(name)) images++
    }
  }
  files = L.rows.length - dirs
  summary =
    [dirs && plural(dirs, 'folder'), files && plural(files, 'file'), files && formatSize(total)]
      .filter(Boolean)
      .join(' · ') || 'Empty folder'
  ct = $('#ct')
  return L.rows.length
}

/**
 * Shows the summary, and gives the parent link's row its own content: an arrow and "Parent
 * folder", with no size or date.
 */
export function initUp() {
  ct.textContent = summary
  up = L.table.querySelector('.up') as Row | null
  if (up) {
    up.cells[0].firstChild.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg><span>Parent folder</span>'
    up.cells[2].textContent = up.cells[1].textContent = ''
  }
}
