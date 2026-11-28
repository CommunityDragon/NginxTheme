// Rows on screen get their icons, thumbnails and match highlights, once they have stayed there a
// moment; and moving between rows with the arrow keys.
import { iconHtml, nameHtml } from '../lib/icons.ts'
import { DWELL } from './constants.ts'
import { hl } from './util.ts'
import { S } from './state.ts'
import type { Part, Seen } from './state.ts'

/** observers: outer blocks, the blocks of those on screen, and their rows (made by watch) */
export let sets: IntersectionObserver, blocks: IntersectionObserver
let rows: IntersectionObserver
const dwell = new Map<Element, number>() // row -> timer until it gets its icon and highlights

/**
 * Rows only count as seen once they have stayed on screen for DWELL ms, so
 * scrolling past draws nothing extra. Only outer blocks are always watched;
 * their blocks, then those blocks' rows, only while they are on screen.
 */
export function watch() {
  for (const t of dwell.values()) clearTimeout(t)
  dwell.clear()
  for (const o of [sets, blocks, rows]) o?.disconnect()
  const stop = (r: Element) => {
    clearTimeout(dwell.get(r))
    dwell.delete(r)
  }
  rows = new IntersectionObserver(es => {
    // on screen as the results come in: part of the first screenful, so no wait
    const now = performance.now() - S.drawT < 300
    for (const { target: r, isIntersecting: on } of es as Seen[]) {
      if (!on) stop(r)
      else if (now) rows.unobserve(r), dress(r)
      else if (!dwell.has(r))
        dwell.set(
          r,
          setTimeout(() => {
            dwell.delete(r)
            rows.unobserve(r)
            dress(r, true)
          }, DWELL),
        )
    }
  })
  const flip =
    (o: IntersectionObserver, inner?: (c: Part) => void) => (es: IntersectionObserverEntry[]) => {
      for (const { target: b, isIntersecting: on } of es as Seen[]) {
        if (!on === !b.on) continue
        b.on = on
        for (const c of b.children as HTMLCollectionOf<Part>) {
          if (c.ic) continue
          if (on) o.observe(c)
          else {
            o.unobserve(c)
            inner?.(c)
          }
        }
      }
    }
  blocks = new IntersectionObserver(flip(rows, stop))
  sets = new IntersectionObserver(
    flip(blocks, b => {
      if (!b.on) return
      b.on = false
      for (const r of b.children) rows.unobserve(r), stop(r)
    }),
  )
}

/** Give a row (or folder heading) its icon, thumbnail and match highlights (fade: its icon fades in). */
export function dress(r: Part, fade?: boolean) {
  if (r.ic || !S.res) return
  r.ic = 1
  r.classList.add('e')
  if (fade) r.classList.add('lz')
  const p = decodeURIComponent(r.getAttribute('href')!.slice(S.res.patch.length + 2))
  const m = marks(p)
  const cut = p.lastIndexOf('/', p.length - 2) + 1
  const shift = (a: number, b: number): [number, number][] =>
    m.filter(([s, e]) => e > a && s < b).map(([s, e]) => [Math.max(s, a) - a, Math.min(e, b) - a])
  if (r.classList.contains('gh')) {
    if (p) (r.firstChild as Element).innerHTML = hl(p, shift(0, p.length))
    return r.insertAdjacentHTML('afterbegin', '<i class="ic fo"></i>')
  }
  const name = p.slice(cut)
  const folder = hl(p.slice(0, cut), shift(0, cut))
  const nm = nameHtml(name, shift(cut, p.length))
  const ic = iconHtml(name, r.getAttribute('href')!)
  r.innerHTML =
    S.view === 'f'
      ? `${ic}<span class="p">${folder}<wbr>${nm}</span>`
      : S.view === 'g'
        ? ic + nm
        : `${ic}${nm}<span class="d">‎${folder}‎</span>`
}

/** The next or previous result row from row r, across blocks and folder headings. */
export function near(r: Element, down: boolean): HTMLElement | null {
  const side = down ? 'nextElementSibling' : 'previousElementSibling'
  const edge = down ? 'firstElementChild' : 'lastElementChild'
  for (let n = r; ; ) {
    let s = n[side]
    for (let up = n; !s; s = up[side])
      if ((up = up.parentNode as Element).classList.contains('rl')) return null
    while (!s.matches('.r,.gh')) s = s[edge]!
    if (s.classList.contains('r')) return s as HTMLElement
    n = s
  }
}

/** Ranges of path p that the query matched, sorted. */
function marks(p: string) {
  const out: [number, number][] = []
  if (S.res!.regex) {
    try {
      const re = new RegExp(S.res!.q, 'gi')
      for (let m: RegExpExecArray | null, k = 0; (m = re.exec(p)) && k < 20; k++) {
        if (m[0].length === p.length) break // the whole path: nothing worth pointing at
        if (m[0]) out.push([m.index, m.index + m[0].length])
        else re.lastIndex++
      }
    } catch {}
    return out
  }
  const l = p.toLowerCase()
  for (const t of S.res!.q.toLowerCase().split(/[\s*]+/))
    if (t)
      for (let i = l.indexOf(t); i >= 0; i = l.indexOf(t, i + t.length)) out.push([i, i + t.length])
  return out.sort((a, b) => a[0] - b[0])
}
