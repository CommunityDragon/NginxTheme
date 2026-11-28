// Search, wired once the page is idle. Works like raw's search always has:
// files whose path matches, in tree order, listed in place of the folder, but as
// you type. Two inputs share one search: the hero one, with its options and tips
// under it, and the nav one, whose panel shows them while it has focus. Matching
// runs in worker/worker.ts; the worker only answers the newest query.
//
// Every result goes in the page, so the browser's find (Cmd/Ctrl F) sees them
// all, and it has to stay quick on slow devices: rows go in as plain text, a
// slice per task so typing and scrolling stay smooth; blocks off screen skip
// style and layout (content-visibility). The first screenful goes in complete
// (icons, thumbnails, match highlights); rows scrolled to later get theirs once
// they have stayed on screen for a moment. While a search is out the folder (or
// the last results) stays put, dimmed, and the field shows the progress. The
// Display menu picks how paths read and how many results to draw; "Show all"
// lifts that cap for one search at a time.
import { esc, icon, label } from '../lib/icons.ts'
import type { SearchContext } from '../shared/search-context.ts'
import type { FromWorker, ToWorker } from '../shared/worker-protocol.ts'
import css from './search.css?inline'
import SearchWorker from '../worker/worker.ts?worker'

const BLOCK = 100 // rows per content-visibility block
const SET = 20 // blocks per outer block, so the browser only tracks a few hundred boxes
const SLICE = 12 // ms of drawing per task
const DWELL = 150 // ms a row scrolled to stays on screen before it gets its icon and highlights
const VIEWS = { s: 'Name and folder', f: 'Full path', g: 'Grouped by folder' }
const LIMITS = [1000, 10000, 50000]
/** the worker's answer to a query */
type Answer = Extract<FromWorker, { t: 'r' }>
/** a patch's file list: downloading (bytes so far, of total when known), then its index's state */
type Progress = { phase: 'dl'; got: number; total: number } | { phase: 'build' | 'ready' | 'error'; msg?: string }
/** a part of the result list, with the flags set on it here: on (an outer block or block that is
 *  on screen) and ic (a row or folder heading that has its icon and highlights) */
type Part = HTMLElement & { on?: boolean; ic?: number }
type Seen = IntersectionObserverEntry & { target: Part }
const pick = <T>(v: T, ok: (v: T) => boolean, d: T) => (ok(v) ? v : d)
let view: string = pick(localStorage.sv, v => v in VIEWS, 's')
let limit = pick(+localStorage.sn, v => LIMITS.includes(v) && localStorage.sn != null, 10000)
let all = '' // the query "Show all" was pressed for

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T
const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)]
let ctx: SearchContext
let worker: Worker
let q: HTMLInputElement, nq: HTMLInputElement, mw: HTMLElement, sr: HTMLElement, main: HTMLElement
let patch: string
let scope = 'l' // l: this folder, g: whole patch
let regex = false
let seq = 0
let timer = 0
let res: (Answer & { q: string; regex: boolean; patch: string }) | null = null // last result + the query it answers
let sent = '' // the newest search sent: what it asked, so asking again is a no-op
let pend = false // a search is out and its answer not in yet
let drawn = 1 // how much of the results is in the page (the bar shows it while drawing)
let drawT = 0 // when the current results started drawing
let inT = 0
let refocus = false // "Search the whole patch" / "Show all" pressed from the keyboard
const state: Record<string, Progress> = {} // patch -> { phase, got, total, msg }

const local = () => scope === 'l' && !!ctx.dir
const where = () => (local() ? `${patch}/${ctx.dir}` : patch)
const text = () => q.value.trim()

export function init(c: SearchContext) {
  ctx = c
  patch = c.patch
  if (!c.dir) scope = 'g'
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  ;[q, nq, mw, sr, main] = ['#q', '#nq', '#mw', '#sr', 'main'].map($) as [HTMLInputElement, HTMLInputElement, HTMLElement, HTMLElement, HTMLElement]
  // the download / indexing progress, in words beside the bar along each field
  for (const i of [q, nq]) i.insertAdjacentHTML('afterend', '<span class="st" aria-hidden="true"></span>')
  // thumbnails fade in once loaded instead of popping in
  for (const t of ['load', 'error']) sr.addEventListener(t, (e: Event) => (e.target as Element).matches?.('img.ic') && (e.target as Element).classList.add('ld'), true)

  // The nav panel holds a copy of the options under the hero search.
  const np = $('#np')
  np.append($('#sw .so').cloneNode(true))
  for (const el of [$('#sw'), np]) {
    el.addEventListener('click', e => {
      const b = (e.target as Element).closest<HTMLElement>('button[data-s],button[data-p],.rx')
      if (!b) return
      if (b.dataset.s) setScope(b.dataset.s)
      else if (b.dataset.p) setPatch(b.dataset.p)
      else setRegex(!regex)
      // a tap on a phone leaves the keyboard as it was (open while typing, shut over results)
      if (!touch()) (el === np ? nq : q).focus()
    })
  }
  // Keep focus in the input while using its options: tapping a pill must not blur
  // the input first, or the options fold away under the finger before the tap lands.
  np.onpointerdown = $('#sw .sf').onpointerdown = e => (e.target as Element).closest('button') && e.preventDefault()
  // The nav groups are only laid out once the nav search shows, so place their pills then.
  mw.addEventListener('pointerenter', slide)
  mw.addEventListener('focusin', slide)
  document.fonts?.ready.then(slide)
  mw.addEventListener('focusin', () => mw.classList.add('on'))
  mw.addEventListener('focusout', e => mw.contains(e.relatedTarget as Node | null) || mw.classList.remove('on'))
  if (mw.contains(document.activeElement)) mw.classList.add('on')

  for (const i of [q, nq]) {
    i.oninput = () => {
      ;(i === q ? nq : q).value = i.value
      run()
    }
    i.addEventListener('focus', load)
    i.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault()
        run(0)
        // on a phone, Search closes the keyboard so the results get the screen
        if (touch()) i.blur()
      } else if (e.key === 'ArrowDown' && sr.querySelector('.r')) {
        e.preventDefault()
        sr.querySelector<HTMLElement>('.r')!.focus()
      } else if (e.key === 'Escape') {
        if (i.value) clear()
        else i.blur()
      } else if (e.altKey && e.code === 'KeyR') {
        e.preventDefault()
        setRegex(!regex)
      } else if (e.altKey && e.code === 'KeyL' && ctx.dir) {
        e.preventDefault()
        setScope(scope === 'l' ? 'g' : 'l')
      }
    }
  }
  $('#qx').onclick = () => {
    clear()
    q.focus()
  }
  sr.onkeydown = e => {
    const r = document.activeElement
    const pv = r?.closest('#sv .popv')
    if (e.key === 'Escape') {
      // closing the Display menu puts you back on its button
      if (menu(false)) return $('#sv>.tb').focus()
      clear()
      input().focus()
    } else if (pv && /^(ArrowDown|ArrowUp|Home|End)$/.test(e.key)) {
      e.preventDefault()
      const it = [...pv.querySelectorAll('button')]
      const i = it.indexOf(r as HTMLButtonElement)
      it[e.key === 'Home' ? 0 : e.key === 'End' ? it.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : it.length - 1)) % it.length].focus()
    } else if (pv && e.key === 'Tab') {
      e.preventDefault()
      menu(false)
      ;(e.shiftKey ? $('#sv>.tb') : $('#sr .sx')).focus()
    } else if (r?.matches('#sv>.tb') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      menu(true, true)
    } else if (r?.classList.contains('r') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      const n = near(r, e.key === 'ArrowDown')
      n ? n.focus() : e.key === 'ArrowUp' && input().focus()
    }
  }
  sr.onclick = e => {
    const b = (e.target as Element).closest('button')
    if (!b) return
    if (b.matches('.sx')) {
      clear()
      if (!touch()) input().focus()
    } else if (b.matches('.gl,.sa')) {
      // Both go away with the answer they ask for: from the keyboard, focus then moves on (show)
      refocus = !e.detail
      if (b.matches('.gl')) return setScope('g')
      all = key()
      run(0)
    } else if (b.matches('#sv>.tb')) menu(!(b.parentNode as Element).classList.contains('on'), !e.detail) // from the keyboard: into the menu
    else if (b.dataset.v) {
      localStorage.sv = view = b.dataset.v
      options()
      if (res) draw()
    } else if (b.dataset.n) {
      localStorage.sn = limit = +b.dataset.n
      options()
      run(0)
    }
  }
  addEventListener('pointerdown', e => (e.target as Element).closest?.('#sv') || menu(false))
  // opened with the mouse, then tabbed away: the menu goes with the focus
  sr.addEventListener('focusout', e => e.relatedTarget && !(e.relatedTarget as Element).closest('#sv') && menu(false))

  // Back from a result: put the search back the way it was.
  const h = history.state
  if (h?.q) {
    q.value = nq.value = h.q
    if (h.p) setPatch(h.p, false)
    scope = h.s || scope
    regex = !!h.rx
  }
  setScope(scope, false)
  setRegex(regex, false)
  if (q.value.trim()) run(0)
  else if (document.activeElement === q || document.activeElement === nq) load()
}

const touch = () => matchMedia('(hover:none)').matches

/** The input you are using: the nav one once the hero has scrolled away. */
const input = () => (document.activeElement === nq || $('#nav').classList.contains('ms') ? nq : q)

function setPatch(p: string, go = true) {
  patch = p
  for (const b of $$('.pt [data-p]')) b.classList.toggle('on', b.dataset.p === p)
  slide()
  placeholder()
  if (go) {
    load()
    run(0)
  }
}

function setScope(s: string, go = true) {
  scope = s
  for (const b of $$('.sc [data-s]')) b.classList.toggle('on', b.dataset.s === s)
  slide()
  placeholder()
  if (go) run(0)
}

function setRegex(on: boolean, go = true) {
  regex = on
  for (const b of $$('.so .rx')) {
    b.classList.toggle('on', on)
    b.setAttribute('aria-pressed', on)
  }
  if (go) run(0)
}

/** Move each group's sliding pill under its selected option. */
function slide() {
  for (const g of $$('.sc,.pt')) {
    const b = g.querySelector<HTMLElement>('.on')
    if (!b?.offsetWidth) continue
    g.style.setProperty('--ix', `${b.offsetLeft}px`)
    g.style.setProperty('--iw', `${b.offsetWidth}px`)
    g.classList.add('sl')
  }
}

function placeholder() {
  q.placeholder = nq.placeholder = `Search in ${local() ? ctx.dir.split('/').pop() : patch}`
}

function load() {
  worker ||= start()
  worker.postMessage({ t: 'load', patch } satisfies ToWorker)
}

function start() {
  const w = new SearchWorker()
  w.onmessage = ({ data: m }: MessageEvent<FromWorker>) => {
    if (m.t === 'r') {
      if (m.id === seq) show(m)
      return
    }
    state[m.patch] = m.t === 'prog' ? { phase: 'dl', got: m.got, total: m.total } : { phase: m.state, msg: m.msg }
    if (m.patch === patch) status()
  }
  return w
}

function run(wait = regex ? 300 : 120) {
  clearTimeout(timer)
  $('#qx').hidden = !q.value
  history.replaceState({ ...history.state, q: text(), p: patch, s: scope, rx: regex }, '')
  if (!text()) return void clear(false)
  load()
  const ask = () => {
    const k = key()
    const n = all === k ? 0 : limit // 0: everything, for this search only
    return JSON.stringify([k, n])
  }
  // The same search again (Enter after typing, a trailing space): keep what is there.
  if (ask() === sent) return
  timer = setTimeout(() => {
    seq++
    sent = ask()
    const n = all === key() ? 0 : limit
    worker.postMessage({ t: 'q', path: true, id: seq, patch, q: text(), scope: local() ? `/${ctx.dir}` : '', regex, limit: n || Infinity } satisfies ToWorker)
    pend = true
    // the folder, or the results there are, stays; it dims if the answer takes a moment
    main.classList.add('wait')
    status()
  }, wait)
}

function clear(empty = true) {
  clearTimeout(timer)
  seq++
  sent = ''
  pend = false
  drawn = 1
  main.classList.remove('wait')
  if (empty) q.value = nq.value = ''
  if (main.classList.contains('srch')) {
    main.classList.add('back')
    setTimeout(() => main.classList.remove('back'), 250)
  }
  clearTimeout(inT)
  inT = 0
  sr.classList.remove('in')
  $('#qx').hidden = !q.value
  res = null
  all = ''
  job++
  watch()
  sr.hidden = true
  sr.innerHTML = ''
  main.classList.remove('srch')
  document.documentElement.classList.remove('sq')
  history.replaceState({ ...history.state, q: '' }, '')
  status()
}

/**
 * Where things stand, without taking the page over: the line along both search
 * fields (the download, then a sweep while indexing or searching, then how much
 * of the results is drawn), the download in words beside it, and aria-busy. A
 * failed download comes back as the search's answer (show).
 */
function status() {
  const s: Progress | { phase?: never } = state[patch] || {}
  const mb = (n: number) => (n / 1e6).toFixed(0)
  const dl = s.phase === 'dl'
  const sweep = !dl && (s.phase === 'build' || (pend && !!text()))
  const on = dl || sweep || drawn < 1
  const f = dl ? (s.total ? Math.max(0.04, s.got / s.total) : 0.04) : sweep ? 1 : drawn
  const mode = dl ? 'd' : sweep ? 's' : on ? 'r' : ''
  for (const pg of $$('.pg')) {
    if (on && pg.dataset.m !== mode) {
      // a new kind of progress starts where it is, rather than sliding over from the last one
      pg.style.transition = 'none'
      pg.style.transform = `scaleX(${f})`
      pg.offsetWidth
      pg.style.transition = ''
    } else if (on) pg.style.transform = `scaleX(${f})`
    pg.dataset.m = mode
    pg.classList.toggle('on', on)
    pg.classList.toggle('sw', sweep)
  }
  const words = dl ? `${mb(s.got)}${s.total ? ` / ${mb(s.total)}` : ''} MB` : s.phase === 'build' ? 'Indexing…' : ''
  for (const st of $$('.st')) {
    st.textContent = words
    st.title = dl ? `Downloading the ${patch} file list, once per patch` : ''
  }
  sr.setAttribute('aria-busy', on)
}

const SLIDERS = '<svg viewBox="0 0 24 24"><path d="M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></svg>'
const X = '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>'

/** What "Show all" applies to: the same text, options and place. */
const key = () => JSON.stringify([text(), regex, patch, local() && ctx.dir])

/**
 * The results header; it takes the page over from the folder the first time.
 * kind: 'err' (in red) or 'none' (nothing found: the card says so, the heading
 * is only read out).
 */
function head(html: string, kind = '') {
  const first = sr.hidden
  if (first) {
    sr.classList.add('in')
    clearTimeout(inT)
    inT = setTimeout(() => sr.classList.remove('in'), 250)
  }
  main.classList.add('srch')
  document.documentElement.classList.add('sq')
  sr.hidden = false
  // Built once per search, so the Display menu stays open while results change.
  if (!sr.firstChild) {
    sr.innerHTML = `<div class="sh"><h1 aria-live="polite"></h1><span class="sb"><span id="sv"><button class="tb" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="svm">${SLIDERS}<span>Display</span></button><div class="popv" id="svm" role="menu" aria-label="Display" aria-describedby="svt"></div></span><button class="tb sx" type="button">${location.pathname === '/' ? 'Back to home' : 'Back to folder'}${X}</button></span></div><div class="rl"></div>`
    options()
  }
  const sh = sr.firstChild as Element
  sh.classList.toggle('err', kind === 'err')
  sh.classList.toggle('none', kind === 'none' || kind === 'err')
  ;(sh.firstChild as Element).innerHTML = html
  // Searching from the nav: show the results from the top, clear of the nav and its open tray.
  if (first && document.activeElement === nq) {
    const y = scrollY
    const np = $('#np')
    const tray = mw.classList.contains('on') && np.offsetHeight ? mw.getBoundingClientRect().top + np.offsetTop + np.offsetHeight : 0
    const top = sr.getBoundingClientRect().top + y - Math.max($('#nav>.w').getBoundingClientRect().bottom, tray) - 8
    if (y > top) scrollTo({ top })
  }
}

/** Nothing to list (no match, or an error): one message, on the same card as the results. */
function empty(msg: string, more = '', err = false) {
  job++
  drawn = 1
  watch()
  list(`rl ne${err ? ' er' : ''}`).innerHTML = `<div class="no"><p>${msg}</p>${more && `<p>${more}</p>`}</div>`
}

/** The Display menu: how paths read, and how many results to draw. */
function options() {
  const m = $('#sv .popv') as HTMLElement | null
  if (!m) return
  // Built once and then only marked, so focus stays on the item you picked. Arrow keys move
  // between the items (sr.onkeydown), so they are out of the Tab order.
  if (!m.firstChild) {
    const it = (data: string, t: string, sub = '') =>
      `<button type="button" role="menuitemradio" tabindex="-1" ${data}><span class="tx">${t}${sub && `<small>${sub}</small>`}</span></button>`
    m.innerHTML =
      '<p id="svp" aria-hidden="true">Paths</p><div role="group" aria-labelledby="svp">' +
      it('data-v="s"', VIEWS.s, 'Name first, its folder dimmed on the right') +
      it('data-v="f"', VIEWS.f, 'The whole path, never cut off') +
      it('data-v="g"', VIEWS.g, 'A heading per folder, its files below') +
      '</div><p id="svn" aria-hidden="true">Results</p><div role="group" aria-labelledby="svn">' +
      LIMITS.map(n => it(`data-n="${n}"`, `Up to ${n.toLocaleString()}`)).join('') +
      '</div><p class="nt" id="svt">More than that? Use “Show all” above the results, each time.</p>'
  }
  for (const b of m.querySelectorAll<HTMLElement>('[data-v],[data-n]')) {
    const on = b.dataset.v ? b.dataset.v === view : +b.dataset.n! === limit
    b.classList.toggle('on', on)
    b.setAttribute('aria-checked', on)
  }
}

/** Open or close the Display menu (focus: onto its checked item); returns whether it was open. */
function menu(open: boolean, focus?: boolean) {
  const sv = $('#sv') as HTMLElement | null
  if (!sv) return false
  const was = sv.classList.contains('on')
  sv.classList.toggle('on', open)
  ;(sv.firstChild as Element).setAttribute('aria-expanded', open)
  if (open && focus) sv.querySelector<HTMLElement>('.popv .on')?.focus()
  return was && !open
}

function show(r: Answer) {
  r.n ??= r.res.length // r.res: the paths, one per line
  res = { ...r, q: text(), regex, patch }
  pend = false
  main.classList.remove('wait')
  const n = r.total.toLocaleString()
  const w = esc(where())
  if (r.err) {
    head(esc(r.err), 'err')
    empty(esc(r.err), '', true)
  } else if (!r.total) {
    // one message, on the card; the heading says the same to a screen reader only
    head(`No files in ${w} match “${esc(res.q)}”`, 'none')
    empty(
      `Nothing in <b>${w.replace(/\//g, '/<wbr>')}</b> matches <code>${esc(res.q)}</code>.`,
      local() ? '<button type="button" class="btn gl">Search the whole patch</button>' : '',
    )
  } else {
    const more = r.capped || r.total > r.n
    const cap = more
      ? ` · showing the first ${r.n.toLocaleString()} <button type="button" class="sa">Show all${r.capped ? '' : ` ${n}`}</button>`
      : ''
    head(`<b>${n}${r.capped ? '+' : ''}</b> file${r.total === 1 ? '' : 's'} in <b>${w.replace(/\//g, '/<wbr>')}</b>${cap}`)
    draw()
  }
  status()
  // The button pressed is gone with the old header or card: rather than dropping to the page,
  // focus goes on to what it asked for (the same button if it is back, the first result, or the
  // field), without scrolling. Only if focus was lost, so typing in the meantime is left alone.
  if (refocus) {
    refocus = false
    const a = document.activeElement
    if (!a || a === document.body || !a.isConnected)
      (sr.querySelector<HTMLElement>('.sh .sa,.rl .gl,.rl .r') || input()).focus({ preventScroll: true })
  }
}

let job = 0 // the draw in progress; a new one stops it
let sets: IntersectionObserver, blocks: IntersectionObserver, rows: IntersectionObserver // observers: outer blocks, the blocks of those on screen, and their rows
const dwell = new Map<Element, number>() // row -> timer until it gets its icon and highlights

/**
 * Every result, as plain text in blocks the browser skips while off screen
 * (blocks of 100 rows, 20 to an outer block). Drawn a slice per task, so even
 * hundreds of thousands of rows never freeze typing or scrolling; find in page
 * sees each block as soon as it is in.
 */
function draw() {
  const my = ++job
  const S = res!.res
  const rl = list(`rl v${view}`)
  watch()
  if (!res!.n) return
  const rowH = view === 'f' || matchMedia('(max-width:640px)').matches ? 52 : 38
  const pre = `/${res!.patch}/`
  const N = S.length
  let pos = 0 // the next line of S
  let done = 0
  let set: Part | null = null
  let setN = 0
  let setPx = 0
  let lastD: string | null = null
  let dE = ''
  let dH = ''
  /** How many lines from `at` are directly in folder d. */
  const count = (d: string, at: number) => {
    let c = 0
    while (at < N && S.startsWith(d, at)) {
      const e = S.indexOf('\n', at)
      const end = e < 0 ? N : e
      const sl = S.indexOf('/', at + d.length)
      if (sl >= 0 && sl < end) break
      c++
      at = end + 1
    }
    return c
  }
  const block = () => {
    let h = ''
    let px = 0
    for (let k = 0; k < BLOCK && pos < N; k++, done++) {
      const e = S.indexOf('\n', pos)
      const p = S.slice(pos, e < 0 ? N : e)
      const at = pos
      pos = e < 0 ? N : e + 1
      const cut = p.lastIndexOf('/') + 1
      const d = p.slice(0, cut)
      if (d !== lastD) {
        lastD = d
        dE = safe(d)
        dH = pre + href(d)
        if (view === 'g') {
          h += `<a class="gh" href="${dH}"><span>${d ? dE : esc(res!.patch)}</span><small>${count(d, at).toLocaleString()}</small></a>`
          px += 44
        }
      }
      const name = safe(p.slice(cut))
      const u = dH + href(p.slice(cut))
      h +=
        view === 'g'
          ? `<a class="r" href="${u}"><span>${name}</span></a>`
          : view === 'f'
            ? `<a class="r" href="${u}"><span class="p">${dE}<span>${name}</span></span></a>`
            : `<a class="r" href="${u}"><span>${name}</span><span class="d">‎${dE}‎</span></a>`
      px += rowH
    }
    // An outer block is filled off the page and goes in whole, so the page only
    // changes every SET blocks; the first goes in at once, being on screen.
    if (!set || setN === SET) {
      set = document.createElement('div')
      set.className = 'bs'
      setN = setPx = 0
      if (!rl.firstChild) put()
    }
    set.insertAdjacentHTML('beforeend', `<div class="bk" style="contain-intrinsic-size:auto ${px}px">${h}</div>`)
    set.style.containIntrinsicSize = `auto ${(setPx += px)}px`
    if (++setN === SET || pos >= N) put()
    else if (set.on) blocks.observe(set.lastChild as Element)
  }
  const put = () => {
    if (!set!.isConnected) rl.append(set!), sets.observe(set!)
    else if (set!.on) blocks.observe(set!.lastChild as Element)
  }
  const step = () => {
    if (my !== job) return
    const t = performance.now()
    do block()
    while (pos < N && performance.now() - t < SLICE)
    // how far the drawing is, on the bar along the field (it only shows if this takes a while)
    const was = drawn
    drawn = pos < N ? done / res!.n : 1
    if (drawn < 1 || was < 1) status()
    if (pos < N) later(step)
  }
  drawT = performance.now()
  step()
  // The first screenful goes in complete, so nothing on it changes once it shows.
  const bk = rl.querySelector('.bk')
  let k = Math.min(BLOCK, Math.ceil((innerHeight || 900) / 34) + 4)
  for (const r of bk ? (bk.children as HTMLCollectionOf<Part>) : []) {
    if (k-- <= 0) break
    dress(r)
  }
}

/** A fresh, empty result list. Swapping the old one out is far cheaper than emptying it. */
function list(cls = 'rl') {
  const rl = document.createElement('div')
  rl.className = cls
  sr.lastChild!.replaceWith(rl)
  return rl
}

/** Escape only when needed: most paths have nothing to escape. */
const safe = (s: string) => (/[&<"]/.test(s) ? esc(s) : s)

/** Run f in a fresh task, after the browser has had a chance to handle input and paint. */
const later = (f: () => void) => {
  const c = new MessageChannel()
  c.port1.onmessage = f
  c.port2.postMessage(0)
}

/** href for a path relative to the patch; encodeURI leaves these three alone. */
const href = (p: string) => encodeURI(p).replace(/[#?&]/g, encodeURIComponent)

/**
 * Rows only count as seen once they have stayed on screen for DWELL ms, so
 * scrolling past draws nothing extra. Only outer blocks are always watched;
 * their blocks, then those blocks' rows, only while they are on screen.
 */
function watch() {
  for (const t of dwell.values()) clearTimeout(t)
  dwell.clear()
  for (const o of [sets, blocks, rows]) o?.disconnect()
  const stop = (r: Element) => {
    clearTimeout(dwell.get(r))
    dwell.delete(r)
  }
  rows = new IntersectionObserver(es => {
    // on screen as the results come in: part of the first screenful, so no wait
    const now = performance.now() - drawT < 300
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
  const flip = (o: IntersectionObserver, inner?: (c: Part) => void) => (es: IntersectionObserverEntry[]) => {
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
function dress(r: Part, fade?: boolean) {
  if (r.ic || !res) return
  r.ic = 1
  r.classList.add('e')
  if (fade) r.classList.add('lz')
  const p = decodeURIComponent(r.getAttribute('href')!.slice(res.patch.length + 2))
  const m = marks(p)
  const cut = p.lastIndexOf('/', p.length - 2) + 1
  const shift = (a: number, b: number): [number, number][] => m.filter(([s, e]) => e > a && s < b).map(([s, e]) => [Math.max(s, a) - a, Math.min(e, b) - a])
  if (r.classList.contains('gh')) {
    if (p) (r.firstChild as Element).innerHTML = hl(p, shift(0, p.length))
    return r.insertAdjacentHTML('afterbegin', '<i class="ic fo"></i>')
  }
  const name = p.slice(cut)
  const folder = hl(p.slice(0, cut), shift(0, cut))
  const nm = label(name, shift(cut, p.length))
  const ic = icon(name, r.getAttribute('href')!)
  r.innerHTML = view === 'f' ? `${ic}<span class="p">${folder}<wbr>${nm}</span>` : view === 'g' ? ic + nm : `${ic}${nm}<span class="d">‎${folder}‎</span>`
}

/** The next or previous result row from row r, across blocks and folder headings. */
function near(r: Element, down: boolean): HTMLElement | null {
  const side = down ? 'nextElementSibling' : 'previousElementSibling'
  const edge = down ? 'firstElementChild' : 'lastElementChild'
  for (let n = r; ; ) {
    let s = n[side]
    for (let up = n; !s; s = up[side]) if ((up = up.parentNode as Element).classList.contains('rl')) return null
    while (!s.matches('.r,.gh')) s = s[edge]!
    if (s.classList.contains('r')) return s as HTMLElement
    n = s
  }
}

const hl = (s: string, m: [number, number][]) => {
  let o = ''
  let i = 0
  for (const [a, b] of m) {
    if (a < i) continue
    o += `${esc(s.slice(i, a))}<mark>${esc(s.slice(a, b))}</mark>`
    i = b
  }
  return o + esc(s.slice(i))
}

/** Ranges of path p that the query matched, sorted. */
function marks(p: string) {
  const out: [number, number][] = []
  if (res!.regex) {
    try {
      const re = new RegExp(res!.q, 'gi')
      for (let m: RegExpExecArray | null, k = 0; (m = re.exec(p)) && k < 20; k++) {
        if (m[0].length === p.length) break // the whole path: nothing worth pointing at
        if (m[0]) out.push([m.index, m.index + m[0].length])
        else re.lastIndex++
      }
    } catch {}
    return out
  }
  const l = p.toLowerCase()
  for (const t of res!.q.toLowerCase().split(/[\s*]+/))
    if (t) for (let i = l.indexOf(t); i >= 0; i = l.indexOf(t, i + t.length)) out.push([i, i + t.length])
  return out.sort((a, b) => a[0] - b[0])
}
