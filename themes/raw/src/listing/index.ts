// The listing: the table fancyindex writes (#list), enhanced in place. Sortable headers, the
// folder's summary (#ct), the home page's cards, tiles and timeline, row icons, thumbnails and
// relative dates (in chunks, so a folder of 10k entries does not block), names cut to fit, list or
// grid view, the filter and the sort.
import { esc, icon, label, THUMB } from '../lib/icons.ts'
import { $ } from '../lib/dom.ts'
import { plural } from '../lib/text.ts'
import { path, segs } from '../lib/context.ts'
import { bytes, human, rel, stamp, when } from '../lib/format.ts'
import { sortPatches } from '../lib/patches.ts'
import { short, versionOf } from '../version/version-of.ts'
import type { Key, Row } from './types.ts'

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
    // Sortable headers: links to nginx's own sort (?C=N|S|M&O=A|D), so a new tab, a reload or a shared
    // link lists the same; a plain click sorts the rows already here (sortBy, below).
    const q = new URLSearchParams(location.search)
    let C = q.get('C') || 'N'
    let O = q.get('O') || 'A'
    table.tHead!.innerHTML = `<tr>${[
      ['N', 'Name'],
      ['S', 'Size'],
      ['M', 'Modified'],
    ]
      .map(([c, t]) => `<th data-c="${c}"><a>${t}<span aria-hidden="true"></span></a></th>`)
      .join('')}</tr>`
    // each link's next order, the arrow and aria-sort follow the current sort (updated in place, so
    // the header just clicked keeps focus)
    const heads = () => {
      for (const th of table.tHead!.rows[0].cells) {
        const on = th.dataset.c === C
        ;(th.firstChild as Element).setAttribute('href', `?C=${th.dataset.c}&O=${on && O === 'A' ? 'D' : 'A'}`)
        th.firstChild!.lastChild!.textContent = on ? (O === 'A' ? '↑' : '↓') : ''
        if (on) th.setAttribute('aria-sort', O === 'A' ? 'ascending' : 'descending')
        else th.removeAttribute('aria-sort')
      }
    }
    heads()

    const tb = table.tBodies[0]
    let rows = [...tb.rows] as Row[]
    // the parent link carries the sort too ("../?C=S&O=D"), and nginx always lists it first
    if (/^\.\.\/(\?|$)/.test(rows[0]?.cells[0].firstChild.getAttribute('href') || '')) rows.shift()!.className = 'up'

    // One cheap read pass: names for the filter, totals for the count.
    const names: string[] = []
    let dirs = 0
    let total = 0
    let images = 0
    for (const tr of rows) {
      const name = tr.cells[0].firstChild.textContent
      names.push(name.toLowerCase())
      if (name.endsWith('/')) dirs++
      else {
        total += bytes(tr.cells[1].textContent)
        if (THUMB.test(name)) images++
      }
    }
    const files = rows.length - dirs
    count = rows.length
    const summary = [dirs && plural(dirs, 'folder'), files && plural(files, 'file'), files && human(total)].filter(Boolean).join(' · ') || 'Empty folder'
    const ct = $('#ct')

    // Home: latest/pbe as cards, this season's patches as tiles, earlier seasons as a
    // timeline below (other folders, e.g. hashes, aren't shown). Without JS it stays the full table.
    if (!segs.length) {
      const href = (r: Row) => r.cells[0].firstChild.getAttribute('href')!
      const by = new Map<string, Row>(rows.map(r => [href(r).replace(/\/$/, ''), r]))
      const nums = sortPatches([...by.keys()].filter(p => /^\d+\.\d+$/.test(p)))
      const major = parseInt(nums[0])
      const inSeason = (p: string) => parseInt(p) === major && /^\d+\.\d+$/.test(p)
      const cur = q.has('C') ? rows.filter(r => inSeason(href(r).replace(/\/$/, ''))) : nums.filter(inSeason).map(p => by.get(p)!)
      for (const r of rows) if (!cur.includes(r)) r.remove()
      tb.append(...cur)
      by.get(nums[0])?.classList.add('nw')
      rows = cur
      names.length = 0
      for (const r of rows) names.push(r.cells[0].firstChild.textContent.toLowerCase())
      table.classList.add('tiles')
      h1.innerHTML = `<span class="sg">${major + 2010}</span><small>Season ${major}</small>`

      const arrow = '<svg viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg>'
      const ch = document.createElement('div')
      ch.id = 'ch'
      ch.innerHTML = ['latest', 'pbe']
        .filter(p => by.has(p))
        .map(p => `<a class="cc${p === 'pbe' ? ' pbe' : ''}" href="/${p}/"><span class="cn"><i class="dot${p === 'pbe' ? ' pbe' : ''}"></i><b>${p === 'latest' ? 'Live' : 'PBE'}</b><span>${p}</span>${arrow}</span><span class="cv">&nbsp;</span><span class="cm">&nbsp;</span></a>`)
        .join('')
      $('#card').before(ch)
      for (const a of ch.children as HTMLCollectionOf<HTMLAnchorElement>) {
        versionOf(a.pathname.slice(1, -1)).then(m => {
          if (!m) return
          // biome-ignore lint/suspicious/noSparseArray: the hole stands in for the full match that [, v] skips
          const [, v, build, branch] = /^(\d+\.\d+)\.(\d+)\+branch\.([^.+]+)/.exec(m.v) || ([, short(m.v)] as string[])
          a.children[1].innerHTML = `${esc(v)}${build ? `<small>.${build}</small>` : ''}`
          a.children[2].innerHTML = [m.t && `Updated ${rel(m.t)}`, branch && `<code>${esc(branch)}</code>`].filter(Boolean).join(' · ') || '&nbsp;'
        })
      }

      const seasons = new Map<number, string[]>()
      for (const p of nums) if (parseInt(p) !== major) seasons.set(parseInt(p), [...(seasons.get(parseInt(p)) || []), p])
      const chev = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>'
      const old = document.createElement('section')
      old.id = 'old'
      old.innerHTML =
        '<h3>Earlier seasons</h3><ol class="tl">' +
        [...seasons]
          .map(
            ([m, l]) =>
              `<li><details><summary><b>${m + 2010}</b><span class="sn">Season ${m}</span><span class="rg">${l.at(-1)} – ${l[0]}</span><span class="nn">${l.length} patches</span>${chev}</summary><div class="cg">${l.map((p, i) => `<a href="${p}/" style="--i:${i}">${p}</a>`).join('')}</div></details></li>`,
          )
          .join('') +
        '</ol>'
      $('#card').after(old)
    }
    ct.textContent = summary

    // Rows: icon + label, relative date. First screenfuls now, the rest in chunks.
    const up = table.querySelector('.up') as Row | null
    if (up) {
      up.cells[0].firstChild.innerHTML = '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg><span>Parent folder</span>'
      up.cells[2].textContent = up.cells[1].textContent = ''
    }
    // Rows in the order nginx gives for column c (N, S, M) and order o (A, D): folders first, then by the
    // column, ties by name.
    let keys: Map<Row, Key>
    const cmp = (x: string | number, y: string | number) => (x < y ? -1 : x > y ? 1 : 0)
    const arrange = (c: string, o: string) => {
      // [folder, name, bytes, time] from the cells as nginx wrote them (kept in titles once enhanced)
      keys ??= new Map<Row, Key>(
        rows.map(r => {
          const [n, s, d] = r.cells
          const a = n.firstChild
          const t = d.title ? d.title.slice(0, -4) : d.textContent
          return [r, [+/\/(\?|$)/.test(a.getAttribute('href')!), (a.title || a.textContent).replace(/\/$/, ''), bytes(s.title || s.textContent), t.length > 10 ? stamp(t) : 0]]
        }),
      )
      const k = ({ N: 1, S: 2, M: 3 } as Record<string, number>)[c]
      const dir = o === 'D' ? -1 : 1
      const K = rows.map(r => keys.get(r)!)
      const idx = K.map((_, i) => i).sort((i, j) => K[j][0] - K[i][0] || cmp(K[i][k], K[j][k]) * dir || cmp(K[i][1], K[j][1]))
      const was = names.slice()
      rows = idx.map(i => rows[i])
      idx.forEach((i, n) => (names[n] = was[i]))
      const f = document.createDocumentFragment()
      for (const r of rows) f.append(r)
      // rows are not scroll anchors while they move, or the page would follow one of them
      table.style.overflowAnchor = 'none'
      tb.append(f)
      requestAnimationFrame(() => table.style.removeProperty('overflow-anchor'))
    }
    // nginx sorts by the exact bytes and seconds; the page has only what it shows ("29.1 KiB", minutes),
    // so a click breaks those ties by name. A listing nginx sorted by size or date gets the same order,
    // or a reload, a shared link or the back button would shuffle the rows a click put in place.
    if (segs.length && (C === 'S' || C === 'M')) arrange(C, O)
    let grid = false
    // In the order nginx listed them (a sort may reorder rows while chunks are still to come). Each row
    // also gets its table roles: the list lays rows out as grids (styles/listing/table.css), which
    // may drop them.
    const todo = [...rows]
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
      const r = (grid && segs.length && (rows.find(r => !r.hidden && !/\/(\?|$)/.test(r.cells[0].firstChild.getAttribute('href')!)) || rows.find(r => !r.hidden))) || null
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
      vis ||= rows.filter(r => !r.hidden)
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
        for (let i = 0; i < rows.length; i++) {
          const hide = !!f && !names[i].includes(f)
          if (rows[i].hidden !== hide) rows[i].hidden = hide, moved = true
          if (!hide) shown++
        }
        if (up && up.hidden !== !!f) up.hidden = !!f, moved = true
        measure()
        if (moved) vis = null, soon()
        nm.hidden = shown > 0 || !rows.length
        ct.textContent = f ? `${shown.toLocaleString()} of ${plural(rows.length, 'item')}` : summary
      })
    }
    fq.onkeydown = e => {
      if (e.key === 'Escape' && fq.value) {
        e.stopPropagation()
        fq.value = ''
        ;(fq.oninput as () => void)()
      } else if (e.key === 'Escape') fq.blur()
      else if (e.key === 'Enter') {
        const r = rows.find(r => !r.hidden)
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
      C = c
      O = o
      heads()
      const u = new URLSearchParams(location.search)
      u.set('C', c)
      u.set('O', o)
      history.replaceState(history.state, '', `?${u}${location.hash}`)
      const keep = `?C=${c}&O=${o}`
      if (up) up.cells[0].firstChild.setAttribute('href', `../${keep}`)
      for (const r of rows) {
        const a = r.cells[0].firstChild
        if (keys.get(r)![0]) a.setAttribute('href', a.getAttribute('href')!.replace(/\?.*$/, '') + keep)
      }
    }
    table.tHead!.onclick = e => {
      const a = (e.target as Element).closest('a')
      if (!a || !segs.length || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      const c = (a.parentNode as HTMLElement).dataset.c!
      sortBy(c, c === C && O === 'A' ? 'D' : 'A')
    }
  }
  return { table, count }
}
