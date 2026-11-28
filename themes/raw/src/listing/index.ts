// The listing: the table fancyindex writes (#list), enhanced in place. initListing sets it up in
// this order: the sortable headers (headers.ts), the read of the rows (read.ts), the home page's
// cards, tiles and timeline (home.ts), the summary and the parent link (read.ts), the order nginx
// gave (arrange.ts), then, below, row icons, thumbnails and relative dates (in chunks, so a folder
// of 10k entries does not block), names cut to fit, list or grid view, the filter and the sort.
// What more than one of them changes is in state.ts (L).
import { icon, label, THUMB } from '../lib/icons.ts'
import { $ } from '../lib/dom.ts'
import { plural } from '../lib/text.ts'
import { path, segs } from '../lib/context.ts'
import { bytes, human, when } from '../lib/format.ts'
import { arrange, initArrange, keys } from './arrange.ts'
import { heads, initHeaders } from './headers.ts'
import { initHome } from './home.ts'
import { ct, files, images, initRead, initUp, names, summary, tb, up } from './read.ts'
import { L } from './state.ts'
import type { Row } from './types.ts'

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

    // Rows: icon + label, relative date. First screenfuls now, the rest in chunks.
    let grid = false
    // In the order nginx listed them (a sort may reorder rows while chunks are still to come). Each row
    // also gets its table roles: the list lays rows out as grids (styles/listing/table.css), which
    // may drop them.
    const todo = [...L.rows]
    // a grid shows a small image at full size (icons.ts data-f); a thumbnail already in stays (.ld) until
    // the full image replaces it
    const big = (img: HTMLImageElement) => {
      if (!img.dataset.f) return
      img.src = img.dataset.f
      img.classList.add('f')
      img.removeAttribute('data-f')
    }
    // A long name loses the middle of its base (icons.ts label): its first part (.b) shows the whole
    // characters that fit, then "…", and what is left of its room stays between the "…" and the rest
    // of the name: a hair on one tile, most of a character on the next. So each first part is cut to
    // what it shows, and the rest follows the "…" alike on every tile: when its cell is first laid out
    // (near the screen, styles/listing/: content-visibility) and whenever the cell changes width,
    // before either is painted.
    let fitted = new WeakMap<Element, number>() // cell -> the width its name was cut for
    // Texts are measured in a box of their own beside the listing, in the names' font: measuring there
    // lays out that box alone, where measuring inside a name laid out the whole listing again (twice
    // for each screenful a scroll brings in: thousands of tiles in a big folder, a stutter). Each start
    // of a first part is measured on its own: Safari gives a part of a text no finer width than a
    // whole pixel, nor a right one for characters an ellipsis hides.
    const FONT = (['fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'fontStretch', 'fontKerning', 'fontFeatureSettings', 'fontVariationSettings', 'fontVariantLigatures', 'fontVariantNumeric', 'fontVariantCaps', 'fontVariantEastAsian', 'fontOpticalSizing', 'fontSynthesis', 'letterSpacing', 'wordSpacing', 'textRendering', 'textTransform'] as const)
    const meter = document.createElement('div')
    meter.setAttribute('aria-hidden', 'true')
    meter.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden;contain:strict;pointer-events:none;white-space:pre;display:flex;flex-direction:column;align-items:flex-start'
    // the widths of each list of texts, in the font of the first part b
    const widths = (b: Element, lists: string[][]) => {
      const cs = getComputedStyle(b)
      for (const p of FONT) if (cs[p] != null) meter.style[p] = cs[p]
      const f = document.createDocumentFragment()
      const ss = lists.map(texts => texts.map(t => (f.appendChild(document.createElement('span')).textContent = t, f.lastChild as HTMLSpanElement)))
      meter.append(f)
      if (!meter.isConnected) document.body.append(meter)
      const ws = ss.map(s => s.map(e => e.getBoundingClientRect().width))
      meter.textContent = ''
      return ws
    }
    const fitNames = new ResizeObserver(es => {
      // the room each first part has: read as laid out, or, for one cut before (to another width),
      // once all of those are let out again
      const bs: HTMLElement[] = []
      const again: HTMLElement[] = []
      for (const { target: td, contentRect: { width } } of es) {
        if (!width || fitted.get(td) === width) continue
        fitted.set(td, width)
        const b = td.firstChild!.lastChild!.firstChild as HTMLElement
        if (b.childNodes.length !== 1) continue
        bs.push(b)
        if (b.style.maxWidth) again.push(b)
      }
      if (!bs.length) return
      const room = new Map<HTMLElement, number>()
      for (const b of bs) if (!b.style.maxWidth) room.set(b, b.getBoundingClientRect().width)
      for (const b of again) b.style.maxWidth = ''
      for (const b of again) room.set(b, b.getBoundingClientRect().width)
      const boxes = bs.map(b => room.get(b)!)
      // the whole first part and the "…", then each start of those too long
      const ws = widths(bs[0], bs.map(b => [b.textContent, '…']))
      const long = bs.flatMap<[HTMLElement, number, number]>((b, i) => (ws[i][0] > boxes[i] + 0.01 ? [[b, boxes[i], ws[i][1]]] : []))
      const pws = !long.length
        ? []
        : widths(
            long[0][0],
            long.map(([b]) => {
              const starts: string[] = []
              let t = ''
              for (const c of b.textContent) starts.push((t += c))
              starts.pop()
              return starts
            }),
          )
      long.forEach(([b, box, e], i) => {
        // the most characters that fit with the "…"
        const w = pws[i]
        let k = w.length
        while (k && w[k - 1] + e > box) k--
        b.style.maxWidth = `${(k && w[k - 1]) + e + 0.25}px`
      })
    })
    document.fonts?.addEventListener?.('loadingdone', () => {
      fitted = new WeakMap()
      for (const lb of table.querySelectorAll('td>a>.lb')) {
        fitNames.unobserve(lb.parentNode!.parentNode as Element)
        fitNames.observe(lb.parentNode!.parentNode as Element)
      }
    })

    const enhance = (from: number, to: number) => {
      for (let i = from; i < to; i++) {
        const tr = todo[i]
        if (tr.hasAttribute('role')) continue // made early, to be measured (view, below)
        const [n, s, d] = tr.cells
        tr.setAttribute('role', 'row')
        n.setAttribute('role', 'cell')
        s.setAttribute('role', 'cell')
        d.setAttribute('role', 'cell')
        const a = n.firstChild
        const name = a.textContent
        const size = s.textContent
        a.innerHTML = icon(name, path + a.getAttribute('href'), bytes(size) < 300 * 1024) + label(name)
        if ((a.lastChild as Element).className === 'lb') fitNames.observe(n)
        // a thumbnail's tile shows its empty square until the image is in
        // (styles/listing/grid.css: a.tn::before)
        if (THUMB.test(name)) {
          a.className = 'tn'
          if (grid) big(a.firstChild as HTMLImageElement)
        }
        if (size === '-') s.textContent = ''
        else (s.title = size), (s.textContent = human(bytes(size)))
        const t = d.textContent
        if (t === '-') d.textContent = ''
        else {
          d.title = `${t} UTC`
          d.textContent = when(t)
        }
      }
    }
    // the first screenful (a grid shows more per screen) before the first paint, the rest in short
    // chunks so taps and scrolls get in between
    const STEP = 250
    const FIRST = 60
    enhance(0, Math.min(todo.length, FIRST))
    const rest = (i: number) => {
      if (i >= todo.length) return
      enhance(i, Math.min(todo.length, i + STEP))
      setTimeout(rest, 0, i + STEP)
    }
    setTimeout(rest, 0, FIRST)
    for (const el of [table, table.tHead!, table.tBodies[0]]) el.setAttribute('role', el === table ? 'table' : 'rowgroup')
    for (const el of table.tHead!.rows[0].cells) el.setAttribute('role', 'columnheader')
    table.tHead!.rows[0].setAttribute('role', 'row')
    if (up) for (const el of [up, ...up.cells]) el.setAttribute('role', el === up ? 'row' : 'cell')
    // thumbnails fade in once loaded (styles/listing/grid.css: #list img.ic.ld)
    const loaded = (e: Event) => (e.target as Element).localName === 'img' && (e.target as Element).classList.add('ld')
    table.addEventListener('load', loaded, true)
    table.addEventListener('error', loaded, true)

    // List / grid. Image-heavy folders open as a grid; a choice sticks per folder for the session.
    const vw = $('#vw')
    const full = () => {
      for (const img of table.querySelectorAll<HTMLImageElement>('img[data-f]')) big(img)
    }
    // Tiles off screen are not laid out (styles/listing/grid.css: content-visibility), and the
    // grid's rows are not sized from them: all take the height of one tile that is always laid out
    // (.ms), which reports it whenever it changes. That is the first file the filter shows (a
    // folder's tile is shorter), or the first folder where it shows none; it is made now if the
    // chunks above have not reached it.
    let measured: Row | null = null
    const th = (h: number) => h && tb.style.setProperty('--th', `${Math.round(h * 100) / 100}px`)
    const tall = new ResizeObserver(([e]) => th(e.contentBoxSize?.[0]?.blockSize ?? e.contentRect.height))
    const measure = () => {
      const r = (grid && segs.length && (L.rows.find(r => !r.hidden && !/\/(\?|$)/.test(r.cells[0].firstChild.getAttribute('href')!)) || L.rows.find(r => !r.hidden))) || null
      if (r === measured) return
      tall.disconnect()
      measured?.classList.remove('ms')
      measured = r
      if (!r) return
      if (!r.hasAttribute('role') && todo.includes(r)) enhance(todo.indexOf(r), todo.indexOf(r) + 1)
      r.classList.add('ms')
      tall.observe(r)
    }
    const view = (v: string) => {
      grid = v === 'g'
      table.classList.toggle('g', grid)
      for (const b of vw.children as HTMLCollectionOf<HTMLElement>) b.classList.toggle('on', b.dataset.v === v), b.setAttribute('aria-pressed', b.dataset.v === v)
      measure()
      if (grid) full()
    }
    // Home is always tiles (no filter or view toggle there, see .home #tools in styles/home.css).
    view(!segs.length ? 'g' : sessionStorage[`v:${path}`] || (images >= 8 && images >= files * 0.6 ? 'g' : 'l'))
    // The observer first reports after a layout with the rows at a guessed height, and Chrome counts
    // their move to the right one as a layout shift, though only the second is painted: measured now,
    // the first layout already has them right.
    const now = () => {
      if (!measured) return
      const cs = getComputedStyle(measured) // its content box, as the observer gives it
      th(parseFloat(cs.height) - (cs.boxSizing === 'border-box' ? parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) : 0))
    }
    now()
    // Rows off screen are skipped (content-visibility), and both engines decide which are near the
    // screen late: Chrome after it has painted a frame, Safari with no margin at all. So rows that a
    // scroll, a switch, a sort or a filter brought on screen painted empty for a frame. The rows within
    // a screen of the view are always laid out (.rv, styles/listing/grid.css), found by position:
    // when the page scrolls, before that frame is laid out, and after a switch, sort or filter once
    // it has been laid out, before it is painted (an observer of a marker that the change nudges
    // runs then; asking for positions in the handler made the browser lay everything out early, and
    // Safari then did it twice). Only the rows that join or leave the band change class, so the
    // ones that stay are not restyled.
    let near = new Set<Row>()
    let vis: Row[] | null = null // the rows shown, in order; reset when the filter or the sort changes them
    const band = () => {
      vis ||= L.rows.filter(r => !r.hidden)
      const next = new Set<Row>()
      const h = innerHeight
      let lo = 0
      let hi = vis.length
      while (lo < hi) {
        const m = (lo + hi) >> 1
        if (vis[m].getBoundingClientRect().bottom < -h) lo = m + 1
        else hi = m
      }
      for (let i = lo; i < vis.length && vis[i].getBoundingClientRect().top < 2 * h; i++) next.add(vis[i])
      for (const r of near) if (!next.has(r)) r.classList.remove('rv')
      for (const r of next) if (!near.has(r)) r.classList.add('rv')
      near = next
    }
    const tick = document.createElement('i')
    tick.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:1px;visibility:hidden;pointer-events:none'
    table.after(tick)
    new ResizeObserver(() => band()).observe(tick) // after tall: the grid's rows have their height by then
    const soon = () => (tick.style.width = tick.style.width === '1px' ? '2px' : '1px')
    addEventListener('scroll', band, { passive: true })
    addEventListener('resize', soon)
    vw.onclick = e => {
      const v = (e.target as Element).closest('button')?.dataset.v
      if (!v) return
      sessionStorage[`v:${path}`] = v
      // no row keeps a size from the other view (styles/listing/: list rows have a height of their
      // own, grid rows a fixed track), so the rows on screen after the switch are the right ones at
      // once
      view(v)
      soon()
    }

    // Filter: substring over names, applied on the next frame.
    const fq = $<HTMLInputElement>('#fq')
    const nm = $('#nm')
    let frame = 0
    let last = ''
    fq.oninput = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const f = fq.value.trim().toLowerCase()
        if (f === last) return
        last = f
        let shown = 0
        let moved = false // a keystroke that shows the same rows leaves them where they are, laid out
        for (let i = 0; i < L.rows.length; i++) {
          const hide = !!f && !names[i].includes(f)
          if (L.rows[i].hidden !== hide) L.rows[i].hidden = hide, moved = true
          if (!hide) shown++
        }
        if (up && up.hidden !== !!f) up.hidden = !!f, moved = true
        measure()
        if (moved) vis = null, soon()
        nm.hidden = shown > 0 || !L.rows.length
        ct.textContent = f ? `${shown.toLocaleString()} of ${plural(L.rows.length, 'item')}` : summary
      })
    }
    fq.onkeydown = e => {
      if (e.key === 'Escape' && fq.value) {
        e.stopPropagation()
        fq.value = ''
        ;(fq.oninput as () => void)()
      } else if (e.key === 'Escape') fq.blur()
      else if (e.key === 'Enter') {
        const r = L.rows.find(r => !r.hidden)
        if (r) location.href = r.cells[0].firstChild.href
      }
    }

    // Sorting: the rows already here (arrange, above), so nothing reloads and the page stays where it
    // is. The URL and the links that carry the sort (parent, folders) follow, so a reload or a shared
    // link lists the same.
    const sortBy = (c: string, o: string) => {
      arrange(c, o)
      vis = null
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
    table.tHead!.onclick = e => {
      const a = (e.target as Element).closest('a')
      if (!a || !segs.length || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      const c = (a.parentNode as HTMLElement).dataset.c!
      sortBy(c, c === L.C && L.O === 'A' ? 'D' : 'A')
    }
  }
  return { table, count }
}
