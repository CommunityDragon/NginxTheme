// Inlined at the end of every listing. Enhances the fancyindex markup in place:
// crumbs + patch switcher, row icons/thumbnails, relative dates, sortable
// headers, filter, list/grid view, theme toggle, and lazy-loads search on first
// use. No framework. Rows are enhanced in chunks so 10k-entry folders don't block.
import { esc, icon, label, THUMB } from './lib/icons.ts'
import type { SearchContext } from './shared/search-context.ts'

/** a listing row as fancyindex writes it: each name cell holds the link */
type Cell = HTMLTableCellElement & { firstChild: HTMLAnchorElement }
type Row = Omit<HTMLTableRowElement, 'cells'> & { cells: HTMLCollectionOf<Cell> }
/** an alias patch's version (content-metadata.json) and when it last changed (its Last-Modified) */
type Meta = { v: string; t: number }
/** raw's sort keys for a row: [folder, name, bytes, time] */
type Key = [number, string, number, number]
/** what raw's /json/ lists for a folder (nginx's autoindex_format json), as far as raw reads it */
type Listing = { name: string; type: string }[]

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T
const dec = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
const HOUR = 36e5
const cached = (k: string, ttl: number) => {
  try {
    const v = JSON.parse(localStorage[k])
    return Date.now() - v.t < ttl ? v.d : undefined
  } catch {}
}
const cache = (k: string, d: unknown) => {
  try {
    localStorage[k] = JSON.stringify({ t: Date.now(), d })
  } catch {}
}
const getJSON = (u: string) => fetch(u).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
const plural = (n: number, w: string) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`

const path = location.pathname
const segs = path.split('/').filter(Boolean)
const patch = segs[0]
const isPatch = (p: string) => /^(latest|pbe|\d+\.\d+)$/.test(p)
const nav = $('#nav')
const root = document.documentElement
// The listing shows once it is made (html.rdy, style.css); should page.ts fail before that, it
// shows as nginx wrote it rather than not at all.
setTimeout(() => root.classList.add('rdy'))

// --- nav: blur as soon as anything scrolls under it; the mini search once the
// hero search is behind it; page colours once the page (not the art) is behind
// it. In light mode the page is a sheet whose top edge sits --st above <main>.
const sheet = $('main')
const solid = () => {
  const h = nav.offsetHeight
  const top = sheet.getBoundingClientRect().top + (parseFloat(getComputedStyle(sheet).getPropertyValue('--st')) || 0)
  // the open phone menu scrolls under the bar too: it keeps the blur (never a tint)
  nav.classList.toggle('blur', scrollY > 0 || root.classList.contains('mo'))
  nav.classList.toggle('ms', $('#sb').getBoundingClientRect().bottom <= h)
  nav.classList.toggle('solid', top <= h / 2 || root.classList.contains('mo'))
  // pinned column names: their panel colour covers what went under them (style.css .stk)
  const th = $('#list thead') as HTMLElement | null
  th?.classList.toggle('stk', th.getBoundingClientRect().top <= h + 1)
}
addEventListener('scroll', solid, { passive: true })
solid()

// --- iPhone Safari 26.0 (html.edge): once a keyboard has been up, Safari keeps the visual
// viewport G px (some 20) shorter than the layout viewport whenever its own bar is small, and then
// draws everything fixed or sticky too high: by as much as the page has moved down since it last
// turned, up to that difference, and back again on the way up (WebKit 297779; only restarting
// Safari clears it). The bar therefore hangs from the bottom of the layout viewport (#nvo,
// style.css): as Safari's bar shrinks, that bottom goes down by as much as Safari takes the bar
// up, with no script in between. What is left to do here is to tell #nvo how far down that is
// (--k): min(G, up + e), where e is how far Safari's bar is out (100lvh - innerHeight) and up is
// how far Safari draws fixed boxes too high, counted from the scroll alone (visualViewport.offsetTop
// is no measure of it) and led by one step of the scroll once two go the same way (a first step of
// 3px or more by 1px only), as what is set here reaches the screen a frame or more late. G is read
// whenever the difference shows (it is 100lvh - visualViewport.height then) and kept in
// sessionStorage by width, as the stale keyboard outlives the page; a tab that turns out to have
// none (no difference with Safari's bar further in than G) gives it up. With no G (any healthy
// Safari), an open keyboard or a zoomed page nothing is set at all. Same as explore's main.ts.
const nvo = $('#nvo') as HTMLElement | null
const vv = window.visualViewport
if (root.classList.contains('edge') && nvo && vv) {
  const F = 1000 / 60 // a frame, ms
  let L = 0 // 100lvh, read again whenever the looks start: Safari can lay a page out before its own bars are in place
  let up = 0 // how far Safari draws fixed boxes too high, px
  let set = 0 // what #nvo has now
  let py = scrollY // the frame before: the scroll,
  let pg = 0 // the difference,
  let pd = 0 // the scroll's step
  let pt = 0 // and its time
  let gw = 0 // the width G belongs to (a turned phone has its own),
  let G = 0 // and G
  let run = 0 // frames still to look at
  let raf = 0 // the next frame's look, once asked for
  let hold = 0 // the keyboard is still leaving until then
  const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
  const typing = () => {
    const e = document.activeElement
    return !!e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || (e as HTMLElement).isContentEditable)
  }
  const keep = (v: number) => {
    G = v
    try {
      sessionStorage.setItem('navg' + gw, '' + v)
    } catch {}
  }
  const pin = () => {
    const t = performance.now()
    const m = (t - pt) / F // frames since the last look
    if (m < 0.4) return // this frame has had its look
    const n = !run && pt ? 1 : m // the looks had stopped: what is new came in the frame before
    const y = scrollY
    const q = Math.abs(vv.scale - 1) > 0.01 || typing() || t < hold // nothing to go by
    const g = q ? 0 : innerHeight - vv.height
    const dy = y - py
    if (!run) L = nvo.getBoundingClientRect().height + set
    if (innerWidth !== gw) {
      gw = innerWidth
      G = 0
      try {
        G = Number(sessionStorage.getItem('navg' + gw)) || 0
      } catch {}
    }
    const e = L - innerHeight
    let c = 0
    if (g > 0.5 && g < 60) {
      if (Math.abs(g + e - G) > 0.25) keep(g + e)
      up = cl(up + dy, 0, g)
      // the scroll's step once the one before went the same way; a first one of 3px a frame or
      // more leads by 1px only, all a lead may cost when the finger turns right after it
      c = cl(
        up + (n < 4 ? (dy * pd > 0 ? dy / n : Math.abs(dy) >= 3 * n ? Math.sign(dy) : 0) : 0),
        0,
        g,
      )
    } else {
      up = 0
      if (!q && e < G - 1) keep(Math.max(e, 0))
    }
    c = q ? 0 : cl(Math.round((c + e) * devicePixelRatio) / devicePixelRatio, 0, G)
    run = dy || g !== pg ? 3 : Math.max(0, run - 1)
    py = y
    pg = g
    pd = m < 4 ? dy : 0 // in real frames, even when the looks had stopped
    pt = t
    if (c !== set) {
      set = c
      nvo.style.setProperty('--k', c + 'px')
    }
  }
  // looked at on every scroll and resize, and once a frame until three have brought nothing new
  const frame = () => {
    raf = 0
    pin()
    if (run) raf = requestAnimationFrame(frame)
  }
  const look = () => {
    pin()
    if (!raf) raf = requestAnimationFrame(frame)
  }
  addEventListener('focusout', () => { hold = performance.now() + 600; look() }, true)
  addEventListener('scroll', look, { passive: true })
  // (the window's own resize too: Safari's bar moves innerHeight alone while the difference shows)
  addEventListener('resize', look)
  vv.addEventListener('resize', look)
  vv.addEventListener('scroll', look)
  look()
}

// --- phones: the menu button opens a full-screen sheet under the nav instead of the
// desktop dropdowns: games, projects, community links, this page and the theme, with
// Support us at the bottom. Built on the first tap, from the desktop menus' links.
const phone = matchMedia('(max-width:860px)')
let menu: (on?: boolean, kb?: boolean, quick?: boolean) => void = () => {}
let shutMenus = () => {}
{
  const pj = $('#pj')
  let mm: HTMLElement
  let tHide = 0
  let sync = () => {}
  const kids = (sel: string) => [...$(sel).children].map(a => a.cloneNode(true))
  const build = () => {
    mm = document.createElement('div')
    mm.id = 'mm'
    mm.hidden = true
    mm.setAttribute('role', 'dialog')
    mm.setAttribute('aria-modal', 'true')
    mm.setAttribute('aria-label', 'Menu')
    const sec = (t: string, cls: string, els: Node[]) => {
      const s = document.createElement('section')
      s.innerHTML = `<h3>${t}</h3><div class="${cls}"></div>`
      ;(s.lastChild as Element).append(...els)
      return s
    }
    const lk = kids('#lpop')
    const pat = lk.pop() as HTMLAnchorElement
    const pg = document.createElement('div')
    pg.innerHTML = `<button type="button" class="mc">${$('#cp svg').outerHTML}<span>Copy URL</span></button><a href="/json${location.pathname}">${$('#js svg').outerHTML}<span>Open as JSON</span></a>`
    const ft = document.createElement('div')
    ft.className = 'mft'
    ft.innerHTML =
      `<div class="mth" role="group" aria-label="Theme"><button type="button" data-t="l">${$('#tt .sun').outerHTML}Light</button><button type="button" data-t="d">${$('#tt .moon').outerHTML}Dark</button></div>` +
      `<a class="sup" href="${pat.href}" target="_blank" rel="noopener">${pat.querySelector('svg')!.outerHTML}Support us</a>`
    // Search sits first: the phone nav has no search button of its own (the bar never reshuffles).
    // It closes the sheet and focuses the search inside this same tap, so iOS raises the keyboard.
    const sr = document.createElement('button')
    sr.type = 'button'
    sr.className = 'msr'
    sr.innerHTML = `${$('#sb>svg').outerHTML}<span></span>`
    sr.onclick = () => {
      menu(false, false, true)
      if (typeof window.openRawSearch === 'function') window.openRawSearch()
      else $('#q').focus({ preventScroll: true })
    }
    const box = document.createElement('div')
    box.className = 'mmi'
    box.append(sr, sec('Games', 'mgm', kids('#gpop')), sec('Projects', 'mpj', kids('#ppop')), sec('Community', 'mlk', lk), sec('This page', 'mpg', [...pg.children]), ft)
    mm.append(box)
    ;(nav.closest('#nvo') || nav).after(mm)
    for (const el of mm.querySelectorAll('[id]')) el.removeAttribute('id')
    const th = mm.querySelectorAll<HTMLButtonElement>('.mth button')
    const mark = () => th.forEach(b => b.setAttribute('aria-pressed', String((b.dataset.t === 'd') === root.classList.contains('dark'))))
    // the theme can change while the sheet is closed (the system, another tab): read it on each open
    sync = () => {
      mark()
      const m = /^(Search in )(.+)$/.exec($<HTMLInputElement>('#q').placeholder)
      ;(sr.lastChild as Element).innerHTML = m ? `${m[1]}<b>${esc(m[2])}</b>` : esc($<HTMLInputElement>('#q').placeholder || 'Search')
    }
    mm.querySelector<HTMLElement>('.mth')!.onclick = e => {
      const b = (e.target as Element).closest('button')
      if (b && b.getAttribute('aria-pressed') === 'false') setTheme(b.dataset.t === 'd'), mark()
    }
    const mc = mm.querySelector<HTMLElement>('.mc')!
    mc.onclick = () =>
      navigator.clipboard.writeText(location.href).then(() => {
        mc.lastChild!.textContent = 'Copied'
        setTimeout(() => (mc.lastChild!.textContent = 'Copy URL'), 1500)
      })
    mm.addEventListener('click', e => (e.target as Element).closest('a[href]') && menu(false))
    mm.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return
      const f = [pj, ...mm.querySelectorAll<HTMLElement>('a[href],button')]
      const j = f.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey ? j <= 0 : j === f.length - 1) {
        e.preventDefault()
        f[e.shiftKey ? f.length - 1 : 0].focus()
      }
    })
  }
  // quick: the sheet goes at once, no fade (the Search row hands straight over to the keyboard)
  menu = (on = !root.classList.contains('mo'), kb, quick) => {
    if (on === root.classList.contains('mo')) return
    if (on && !mm) build()
    clearTimeout(tHide)
    pj.setAttribute('aria-expanded', String(on))
    pj.setAttribute('aria-label', on ? 'Close menu' : 'Menu')
    if (on) {
      $('#mw').classList.remove('on')
      shutMenus()
      ;(document.activeElement as HTMLElement | null)?.blur?.()
      sync()
      mm.hidden = false
      mm.scrollTop = 0
      void mm.offsetWidth
      root.classList.add('mo')
      if (kb) mm.querySelector<HTMLElement>('a[href],button')?.focus()
    } else {
      if (quick) {
        root.classList.add('mmq')
        mm.hidden = true
        requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('mmq')))
      } else tHide = setTimeout(() => (mm.hidden = true), 250)
      root.classList.remove('mo')
      if (kb) pj.focus()
    }
    solid()
  }
  // only the phone's icon-only button needs a name of its own; on desktop it reads "Projects"
  const named = () => (phone.matches ? pj.setAttribute('aria-label', root.classList.contains('mo') ? 'Close menu' : 'Menu') : pj.removeAttribute('aria-label'))
  named()
  addEventListener('keydown', e => e.key === 'Escape' && root.classList.contains('mo') && menu(false, true))
  phone.addEventListener('change', () => {
    phone.matches || menu(false)
    named()
  })
}

// --- nav menus (v5 navmenu): one panel under the nav grows from the button, then
// morphs between the menus, sliding the old one out and the new one in. A mouse
// opens them on hover; clicks, touch and the keyboard work as well.
{
  const btns = ['#gm', '#pj', '#lk'].map($)
  const pops = ['#gpop', '#ppop', '#lpop'].map($)
  const box = $('.nmp')
  const nm = $('.nm')
  const outs = new Map<HTMLElement, number>()
  let cur = -1
  let opened = 0
  let tOpen = 0
  let tShut = 0
  let tHide = 0
  const place = (i: number) => {
    const r = btns[i].getBoundingClientRect()
    const p = pops[i]
    const x = Math.max(8, Math.min(r.left, innerWidth - p.offsetWidth - 8))
    box.style.top = `${r.bottom + 8}px`
    box.style.left = `${x}px`
    nm.style.width = `${p.offsetWidth}px`
    nm.style.height = `${p.offsetHeight}px`
    nm.style.transformOrigin = `${r.left + r.width / 2 - x}px 0`
  }
  const open = (i: number) => {
    clearTimeout(tShut)
    clearTimeout(tHide)
    if (i === cur) return
    const p = pops[i]
    clearTimeout(outs.get(p))
    outs.delete(p)
    p.classList.remove('nmo')
    p.hidden = false
    if (cur < 0 || box.hidden || nm.classList.contains('nme')) {
      // first open: no slide, the panel scales in from the button
      for (const o of pops) if (o !== p) o.hidden = true
      box.hidden = false
      box.classList.add('ni')
      nm.classList.remove('nme')
      nm.classList.add('nms')
      p.classList.remove('nmi')
      place(i)
      void nm.offsetWidth
      box.classList.remove('ni')
      nm.classList.remove('nms')
    } else {
      const old = pops[cur]
      const fwd = i > cur
      p.style.setProperty('--nx', fwd ? '50%' : '-50%')
      old.style.setProperty('--nx', fwd ? '-50%' : '50%')
      p.classList.add('nmi')
      void nm.offsetWidth
      place(i)
      p.classList.remove('nmi')
      old.classList.add('nmo')
      outs.set(old, setTimeout(() => {
        outs.delete(old)
        old.classList.remove('nmo')
        if (pops[cur] !== old) old.hidden = true
      }, 350))
      btns[cur].setAttribute('aria-expanded', 'false')
    }
    cur = i
    btns[i].setAttribute('aria-expanded', 'true')
  }
  const shut = (focus?: boolean) => {
    clearTimeout(tOpen)
    clearTimeout(tShut)
    if (cur < 0) return
    btns[cur].setAttribute('aria-expanded', 'false')
    if (focus) btns[cur].focus()
    cur = -1
    nm.classList.add('nme')
    tHide = setTimeout(() => {
      box.hidden = true
      nm.classList.remove('nme')
      for (const p of pops) p.hidden = true
    }, 150)
  }
  const later = () => {
    clearTimeout(tOpen)
    clearTimeout(tShut)
    tShut = setTimeout(shut, 50)
  }
  const links = () => (cur < 0 ? [] : [...pops[cur].querySelectorAll<HTMLElement>('a[href]')])
  btns.forEach((b, i) => {
    b.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || phone.matches) return
      clearTimeout(tShut)
      clearTimeout(tOpen)
      if (cur >= 0) {
        if (cur !== i) opened = Date.now()
        open(i)
      } else
        tOpen = setTimeout(() => {
          opened = Date.now()
          open(i)
        }, 50)
    })
    b.addEventListener('pointerleave', e => e.pointerType === 'mouse' && later())
    // a click right after hover opened it keeps it open
    // On a phone the menu button opens the sheet; the game chip still opens its own dropdown, as on explore.
    b.onclick = e => {
      if (phone.matches && b === btns[1]) return shut(), menu(undefined, !e.detail)
      if (phone.matches) menu(false)
      cur === i && Date.now() - opened > 400 ? shut() : open(i)
    }
    b.onkeydown = e => {
      const k = e.key
      if (phone.matches && b === btns[1]) return
      if (k === 'ArrowDown' || (k === 'Tab' && !e.shiftKey && cur === i)) {
        e.preventDefault()
        open(i)
        links()[0]?.focus()
      } else if (!phone.matches && (k === 'ArrowRight' || k === 'ArrowLeft')) {
        const vis = btns.filter(x => x.offsetParent)
        const n = vis[(vis.indexOf(b) + (k === 'ArrowRight' ? 1 : -1) + vis.length) % vis.length]
        if (!n) return
        e.preventDefault()
        n.focus()
        if (cur >= 0) open(btns.indexOf(n))
      }
    }
  })
  box.addEventListener('pointerenter', () => {
    clearTimeout(tShut)
    clearTimeout(tHide)
  })
  box.addEventListener('pointerleave', e => e.pointerType === 'mouse' && later())
  box.addEventListener('keydown', e => {
    const l = links()
    const j = l.indexOf(document.activeElement as HTMLElement)
    const k = e.key
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault()
      const n = j + (k === 'ArrowDown' ? 1 : -1)
      n < 0 ? btns[cur]?.focus() : l[Math.min(n, l.length - 1)]?.focus()
    } else if (k === 'Tab') {
      if (e.shiftKey && j <= 0) {
        e.preventDefault()
        btns[cur]?.focus()
      } else if (!e.shiftKey && j === l.length - 1) {
        // on to whatever follows the button in the nav
        e.preventDefault()
        const b = btns[cur]
        const all = [...nav.querySelectorAll<HTMLElement>('a[href],button,input')].filter(x => x.offsetParent && !box.contains(x))
        shut()
        all[all.indexOf(b) + 1]?.focus()
      }
    }
  })
  box.addEventListener('click', e => (e.target as Element).closest('a') && shut())
  addEventListener('keydown', e => e.key === 'Escape' && cur >= 0 && shut(true))
  addEventListener('pointerdown', e => cur >= 0 && !box.contains(e.target as Node) && !btns.some(b => b.contains(e.target as Node)) && shut(), { passive: true })
  // a phone's toolbars coming and going resize the window too: only a new width moves the buttons
  let wide = innerWidth
  addEventListener('resize', () => innerWidth !== wide && ((wide = innerWidth), shut()), { passive: true })
  shutMenus = () => shut()
}

// theme: no transition runs across the switch, or the nav's colour fade trails the page. The new
// colours take one style pass over the page (solid() reads layout), then whatever transitions that
// pass started skip to their end. (A class that turned transitions off cost a second full pass.)
const setTheme = (dark: boolean) => {
  const had = new Set(document.getAnimations?.())
  root.classList.toggle('dark', dark)
  try {
    localStorage.t = dark ? 'd' : 'l'
  } catch {}
  solid()
  for (const a of document.getAnimations?.() ?? []) if ('transitionProperty' in a && !had.has(a)) a.finish()
}
$('#tt').onclick = () => setTheme(!root.classList.contains('dark'))
const cp = $('#cp')
cp.onclick = () =>
  navigator.clipboard.writeText(location.href).then(() => {
    cp.lastChild!.textContent = 'Copied'
    setTimeout(() => (cp.lastChild!.textContent = 'Copy URL'), 1500)
  })
$<HTMLAnchorElement>('#js').href = `/json${path}`

// --- crumbs: "/latest/game/assets/" -> [• latest 16.23 v] › game › assets ----
// Always one line. When the path doesn't fit, folders fold into a "…" menu from the
// left (the parent goes last), and a current folder too long for what's left ends in
// an ellipsis (full name in its title).
const chev = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>'
const sep = '<svg class="sp" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>'
let crumbs = segs.length ? '' : '<span class="sg cur">All patches</span>'
segs.forEach((s, i) => {
  const href = `/${segs.slice(0, i + 1).join('/')}/`
  const name = esc(dec(s))
  if (i === 0 && isPatch(s)) {
    const dot = s === 'latest' ? '<span class="dot"></span>' : s === 'pbe' ? '<span class="dot pbe"></span>' : ''
    // the version an alias points at: the last one known (any age) from the start, or room kept for
    // it, so the crumbs do not move when it comes in (versionOf below)
    const alias = s === 'latest' || s === 'pbe'
    const last = alias && cached(`m:${s}`, Infinity)?.v
    const pv = last ? `<i id="pv">${esc(last.split('.').slice(0, 2).join('.'))}</i>` : `<i id="pv"${alias ? ' class="wt">00.00' : '>'}</i>`
    crumbs += `<span class="pp"><a href="${href}">${dot}${esc(s)}${pv}</a><span class="pc">${chev}<select id="ps" aria-label="Switch patch"><option>${esc(s)}</option></select></span></span>`
  } else if (i === 0) crumbs += '<a class="sg" href="/">RAW</a>'
  if (!i && segs.length > 1) crumbs += `<span id="cx" hidden>${sep}<button class="sg" type="button" aria-label="Show hidden folders" aria-expanded="false">…</button><span class="popv" role="menu"></span></span>`
  if (i === 0 && isPatch(s)) return
  crumbs += i === segs.length - 1
    ? `<span class="cr">${sep}<span class="sg cur" title="${name}">${name}</span></span>`
    : `<span class="fd">${sep}<a class="sg" href="${href}" title="${name}">${name}</a></span>`
})
const h1 = $('#card h1')
h1.innerHTML = crumbs
const cx = $('#cx') as HTMLElement | null
const cur = h1.querySelector('.cur')
let fw = -1
const fit = (force?: boolean) => {
  if (!cx) return
  // the same width and text fit the same: nothing to undo and redo
  if (h1.clientWidth === fw && force !== true) return
  fw = h1.clientWidth
  const fds = h1.querySelectorAll<HTMLElement>('.fd')
  fds.forEach(f => (f.hidden = false))
  cx.hidden = true
  h1.classList.add('ms')
  let n = 0
  if (h1.scrollWidth > h1.clientWidth + 1) {
    cx.hidden = false
    while (n < fds.length && h1.scrollWidth > h1.clientWidth + 1) fds[n++].hidden = true
  }
  h1.classList.remove('ms')
  ;(cx.lastChild as HTMLElement).style.setProperty('--ind', n > 5 ? '10px' : '16px')
  ;(cx.lastChild as Element).innerHTML = [...fds].slice(0, n).map((f, d) => `<a role="menuitem" href="${(f.lastChild as Element).getAttribute('href')}" style="--d:${d}"><i class="ic fo"></i><span>${(f.lastChild as Element).innerHTML}</span></a>`).join('') +
    // touch has no title tooltip: a cut-off current folder is spelled out at the end
    (cur && cur.scrollWidth > cur.clientWidth ? `<span class="ns" style="--d:${n}"><i class="ic fo"></i><span>${cur.innerHTML}</span></span>` : '')
  shut()
}
const shut = () => cx && (cx.classList.remove('on'), cx.children[1].setAttribute('aria-expanded', 'false'))
// fit() measures, so it waits for the next frame: called here it would lay out the whole page (the
// table not yet enhanced) only for the table below to undo it
let raf = 0
let forced = false
const refit = (force?: boolean) => {
  forced ||= force === true
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(() => {
    const f = forced
    forced = false
    fit(f)
  })
}
if (cx) {
  const btn = cx.children[1] as HTMLElement
  const pop = cx.lastChild as HTMLElement
  btn.onclick = () => {
    if (cx.classList.contains('on')) return shut()
    cx.classList.add('on')
    btn.setAttribute('aria-expanded', 'true')
    // under the "…", kept inside the column
    pop.style.left = `${Math.max(0, Math.min(btn.offsetLeft - 6, h1.clientWidth - pop.offsetWidth))}px`
  }
  addEventListener('pointerdown', e => cx.contains(e.target as Node) || shut())
  addEventListener('keydown', e => e.key === 'Escape' && cx.classList.contains('on') && (shut(), btn.focus()))
  new ResizeObserver(() => refit()).observe(h1)
  if (document.fonts?.status === 'loading') document.fonts.ready.then(() => refit(true))
}
refit()

// "latest" / "pbe" are aliases: show which version they point at, and when it last changed
// (the file's Last-Modified; the folder's own mtime goes stale).
const short = (v: string) => v.split('.').slice(0, 2).join('.')
const asked: Record<string, Promise<Meta | null>> = {}
const versionOf = (p: string): Promise<Meta | null> => {
  const v = cached(`m:${p}`, HOUR)
  if (v !== undefined) return Promise.resolve(v)
  return (asked[p] ??= fetch(`/${p}/content-metadata.json`)
    .then(r => (r.ok ? r.json() : Promise.reject(r.status)).then(j => ({ v: j.version, t: Date.parse(r.headers.get('last-modified')!) || 0 })))
    .catch(() => null)
    .then(m => (cache(`m:${p}`, m), delete asked[p], m)))
}
if (patch === 'latest' || patch === 'pbe')
  versionOf(patch).then(m => {
    const pv = $('#pv')
    const wait = pv.classList.contains('wt')
    const v = m ? short(m.v) : wait ? '' : pv.textContent
    if (v === pv.textContent && !wait) return
    pv.textContent = v
    pv.classList.remove('wt') // fades in (style.css)
    refit(true)
  })
// The games menu's LoL line (.gv: the dropdown's and the sheet's): what latest and pbe point at. The
// last one known is there from the start, so no text arrives under the finger; it is checked while
// the page is idle (or as soon as a finger heads for the menu), and a changed one fades in. Each
// half is a no-wrap span, so a narrow tile breaks the line at the dot, never inside "Latest 16.23";
// the sheet keeps room for two lines (style.css), so the tile never grows under the finger.
{
  const put = (el: Element, s: string) =>
    el.replaceChildren(
      ...s.split(' · ').flatMap((t, i) => {
        const b = document.createElement('span')
        b.textContent = t
        return i ? [' · ', b] : [b]
      }),
    )
  const fill = (s: string) => {
    for (const el of document.querySelectorAll('.gv')) {
      if (el.textContent === s) continue
      put(el, s)
      if (!matchMedia('(prefers-reduced-motion:reduce)').matches) el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
    }
  }
  try {
    if (localStorage.gv) for (const el of document.querySelectorAll('.gv')) put(el, localStorage.gv)
  } catch {}
  let started: Promise<void> | undefined
  const load = () =>
    (started ??= Promise.all(['latest', 'pbe'].map(versionOf)).then(([l, p]) => {
      if (!l || !p) return
      const s = `Latest ${short(l.v)} · PBE ${short(p.v)}`
      try {
        localStorage.gv = s
      } catch {}
      fill(s)
    }))
  ;(window.requestIdleCallback || setTimeout)(load)
  for (const b of document.querySelectorAll('#gm,#pj')) b.addEventListener('pointerdown', load, { once: true, passive: true })
}

// Patch switcher: same path in another patch, falling back up the tree if it
// doesn't exist there. The patch list is fetched on first hover and cached.
const ps = $('#ps') as HTMLSelectElement | null
if (ps) {
  const fill = (list: string[]) => {
    ps.innerHTML = list.map(p => `<option${p === patch ? ' selected' : ''}>${p}</option>`).join('')
  }
  const load = () => {
    const l = cached('patches', HOUR)
    if (l) return fill(l)
    getJSON('/json/').then((j: Listing) => {
      const l = sortPatches(j.filter(e => e.type === 'directory' && isPatch(e.name)).map(e => e.name))
      cache('patches', l)
      fill(l)
    }, () => {})
  }
  const l = cached('patches', 30 * 24 * HOUR)
  if (l) fill(l)
  ps.parentNode!.addEventListener('pointerenter', load, { once: true })
  ps.addEventListener('focus', load, { once: true })
  ps.onchange = async () => {
    const rest = segs.slice(1)
    while (rest.length) {
      const r = await fetch(`/json/${ps.value}/${rest.join('/')}/`, { method: 'HEAD' }).catch(() => ({}) as Partial<Response>)
      if (r.ok) break
      rest.pop()
    }
    location.href = `/${[ps.value, ...rest].join('/')}/${location.search}`
  }
}

/** latest, pbe, then versions newest first. */
function sortPatches(l: string[]) {
  const rank = (p: string) => (p === 'latest' ? -2 : p === 'pbe' ? -1 : 0)
  const num = (p: string) => p.split('.').map(Number)
  return l.sort((a, b) => {
    const r = rank(a) - rank(b)
    if (r || rank(a)) return r
    const [x, y] = [num(a), num(b)]
    return y[0] - x[0] || y[1] - x[1]
  })
}

// --- table -----------------------------------------------------------------
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const UNIT: Record<string, number> = { B: 1, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 }
const bytes = (s: string) => {
  const [n, u] = s.split(' ')
  return (n as unknown as number) * (UNIT[u] || 0) || 0 // the number string coerces
}
/** bytes -> "25.9 KiB": binary units, as nginx lists them and explore shows them */
const human = (n: number) => {
  const u = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let i = 0
  while (n >= 1024 && i < 4) (n /= 1024), i++
  return i ? `${n.toFixed(1)} ${u[i]}` : `${n} B`
}
const now = Date.now()
const thisYear = new Date().getUTCFullYear()
/** "2026-Jun-06 04:10" (UTC) -> epoch ms */
function stamp(t: string) {
  return Date.UTC(+t.slice(0, 4), MON.indexOf(t.slice(5, 8)), +t.slice(9, 11), +t.slice(12, 14), +t.slice(15, 17))
}
/** "2026-Jun-06 04:10" (UTC) -> "3 hours ago" / "6 Jun" / "6 Jun 2024" */
function when(t: string) {
  return rel(stamp(t))
}
/** epoch ms -> "3 hours ago" / "6 Jun" / "6 Jun 2024" */
function rel(ms: number) {
  const ago = (now - ms) / 6e4
  if (ago >= 0 && ago < 60) return ago < 1 ? 'just now' : `${Math.floor(ago)} min ago`
  if (ago >= 0 && ago < 1440) return plural(Math.floor(ago / 60), 'hour') + ' ago'
  if (ago >= 0 && ago < 10080) return plural(Math.floor(ago / 1440), 'day') + ' ago'
  const d = new Date(ms)
  const y = d.getUTCFullYear()
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}${y === thisYear ? '' : ` ${y}`}`
}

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
  // also gets its table roles: the list lays rows out as grids (style.css), which may drop them.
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
  // (near the screen, style.css: content-visibility) and whenever the cell changes width, before
  // either is painted.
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
      // a thumbnail's tile shows its empty square until the image is in (style.css: a.tn::before)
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
  // thumbnails fade in once loaded (style.css: #list img.ic)
  const loaded = (e: Event) => (e.target as Element).localName === 'img' && (e.target as Element).classList.add('ld')
  table.addEventListener('load', loaded, true)
  table.addEventListener('error', loaded, true)

  // List / grid. Image-heavy folders open as a grid; a choice sticks per folder for the session.
  const vw = $('#vw')
  const full = () => {
    for (const img of table.querySelectorAll<HTMLImageElement>('img[data-f]')) big(img)
  }
  // Tiles off screen are not laid out (style.css: content-visibility), and the grid's rows are not
  // sized from them: all take the height of one tile that is always laid out (.ms), which reports it
  // whenever it changes. That is the first file the filter shows (a folder's tile is shorter), or
  // the first folder where it shows none; it is made now if the chunks above have not reached it.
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
  // Home is always tiles (no filter or view toggle there, see .home in style.css).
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
  // a screen of the view are always laid out (.rv, style.css), found by position: when the page
  // scrolls, before that frame is laid out, and after a switch, sort or filter once it has been laid
  // out, before it is painted (an observer of a marker that the change nudges runs then; asking for
  // positions in the handler made the browser lay everything out early, and Safari then did it twice).
  // Only the rows that join or leave the band change class, so the ones that stay are not restyled.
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
    // no row keeps a size from the other view (style.css: list rows have a height of their own, grid
    // rows a fixed track), so the rows on screen after the switch are the right ones at once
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

// --- search: search.ts wires it once the page is idle
const ctx: SearchContext = {
  patch: isPatch(patch) ? patch : 'latest',
  dir: isPatch(patch) ? segs.slice(1).map(dec).join('/') : '',
  patches: () => {
    const l = cached('patches', HOUR)
    if (l) return Promise.resolve(l)
    return getJSON('/json/').then(
      (j: Listing) => {
        const l = sortPatches(j.filter(e => e.type === 'directory' && isPatch(e.name)).map(e => e.name))
        cache('patches', l)
        return l
      },
      () => cached('patches', 30 * 24 * HOUR) || [],
    )
  },
}
// The pills under the hero search start out right, so nothing moves when search.ts wires them.
const where = ctx.dir ? ctx.dir.split('/').pop() : ctx.patch
$<HTMLInputElement>('#q').placeholder = $<HTMLInputElement>('#nq').placeholder = `Search in ${where}`
// The nav search shows its placeholder with the scope in bold, as the phone menu's Search row and
// explore do. The field keeps its own (screen readers, :placeholder-shown), unpainted; .ph draws it
// over the field and follows it whoever changes it (search.ts narrows and widens the scope).
{
  const n = $<HTMLInputElement>('#nq')
  const ph = $('#ms .ph')
  const put = () => {
    const m = /^(Search in )(.+)$/.exec(n.placeholder)
    ph.innerHTML = m ? `${m[1]}<b>${esc(m[2])}</b>` : esc(n.placeholder)
  }
  put()
  new MutationObserver(put).observe(n, { attributeFilter: ['placeholder'] })
}
// On home and at the top of a patch there is no folder to narrow to: "Current folder" would
// search the whole patch, same as Global, so the scope pills are left out there.
if (ctx.dir) $('.sc [data-s=l]').title = `${ctx.patch}/${ctx.dir}/ and its subfolders (Alt L)`
else for (const g of document.querySelectorAll<HTMLElement>('.sc')) g.hidden = true
if (!$(`.pt [data-p="${ctx.patch}"]`)) $('.pt').insertAdjacentHTML('beforeend', `<button type="button" data-p="${ctx.patch}">${ctx.patch}</button>`)
$(`.pt [data-p="${ctx.patch}"]`).classList.add('on')
// The listing, its heading and the search scope are made: show them, fading in if a frame already
// went out without them.
root.classList.add('rdy', ...(performance.getEntriesByType?.('paint').length ? ['rdf'] : []))
let mod: Promise<typeof import('./search/search.ts')> | undefined
const search = () => (mod ||= import('./search/search.ts').then(m => (m.init(ctx), m)))
;(window.requestIdleCallback || setTimeout)(search)
for (const el of [$('#sw'), $('#mw')]) {
  el.addEventListener('pointerenter', search, { once: true })
  el.addEventListener('focusin', search, { once: true })
}
// "/" goes to the search you can see: the hero one, or the nav one once the hero is gone.
const focusSearch = () => {
  const n = $('#nq')
  if (nav.classList.contains('ms') && n.offsetParent) return n.focus()
  if (nav.classList.contains('ms')) scrollTo({ top: 0 })
  $('#q').focus()
}
// Search from anywhere, for the phone menu's Search row: called inside its tap, so iOS raises the
// keyboard. The nav field where it shows; otherwise the hero one, the page put back at the top at
// once (the closing sheet covers the jump), so the query stays in view over its results.
window.openRawSearch = () => {
  search()
  const n = $('#nq')
  if (nav.classList.contains('ms') && n.offsetParent) return n.focus()
  if (scrollY > 0) scrollTo({ top: 0 })
  $('#q').focus({ preventScroll: true })
}
// Phones: the nav search is an icon; a tap opens it as a field across the nav, right
// where you are (the class shows the input, so it can take focus in the same tap).
$('#ms').addEventListener('click', e => {
  const mw = $('#mw')
  if ((e.target as Element).closest('#nx')) {
    e.preventDefault()
    mw.classList.remove('on')
    return $('#nq').blur()
  }
  if (mw.classList.contains('on') || !nav.classList.contains('ms')) return
  mw.classList.add('on')
  $('#nq').offsetParent ? $('#nq').focus() : focusSearch()
})
addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || (e.target as HTMLElement).isContentEditable
  if ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) || (e.key === 'k' && (e.ctrlKey || e.metaKey))) {
    e.preventDefault()
    focusSearch()
  } else if (e.key === 'f' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && table && segs.length) {
    e.preventDefault()
    $('#fq').focus()
  }
})

// --- search metadata -----------------------------------------------------------
// nginx sends one <head> for every folder (the site-wide title, description and link
// preview, all an unfurler sees: none run JS). Search engines render, so each folder gets
// its own title, description, canonical URL, robots and breadcrumb trail here.
{
  const O = 'https://raw.communitydragon.org'
  const SITE = 'CommunityDragon RAW'
  const head = document.head
  const tag = <K extends keyof HTMLElementTagNameMap>(t: K, sel: string, set: (e: HTMLElementTagNameMap[K]) => void) => {
    let e = head.querySelector<HTMLElementTagNameMap[K]>(sel)
    if (!e) e = head.appendChild(document.createElement(t))
    set(e)
  }
  const meta = (k: string, v: string) => tag('meta', `meta[name=${k}]`, m => ((m.name = k), (m.content = v)))
  // browser chrome follows the in-page theme, which can differ from the system one
  const tc = () => {
    for (const m of head.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')) m.content = root.classList.contains('dark') ? '#000' : '#f3f3f3'
  }
  tc()
  new MutationObserver(tc).observe(root, { attributeFilter: ['class'] })

  const names = segs.map(dec)
  const ch = isPatch(patch) ? patch : ''
  const chan = ch === 'pbe' ? 'PBE' : ch === 'latest' ? 'latest' : ch && `patch ${ch}`
  const sub = names.slice(ch ? 1 : 0)
  if (segs.length) {
    // Titles name the page, not the path: "ahri - RAW - CommunityDragon". The folder path is in
    // the description and the breadcrumbs. latest is the default channel, so only PBE and past
    // patches are marked: "ahri (PBE)", "ahri (14.10)".
    const FILES = 'unpacked from the game client, converted to open formats and linkable.'
    const n = count ? `${count.toLocaleString('en')} files and folders, ` : ''
    const label = ch === 'pbe' ? 'PBE' : ch
    const tag = ch && ch !== 'latest' ? ` (${label})` : ''
    if (ch && !sub.length) {
      document.title = `${label} - RAW - CommunityDragon`
      meta('description', `Every file in League of Legends (${chan}): ${n}${FILES}`)
    } else {
      document.title = `${sub[sub.length - 1]}${tag} - RAW - CommunityDragon`
      meta('description', `${sub.join('/')}/ in League of Legends${ch ? ` (${chan})` : ''}: ${n}${FILES}`)
    }
  }
  // one URL per folder: the sort links (?C=N&O=A) are display state
  tag('link', 'link[rel=canonical]', l => ((l.rel = 'canonical'), (l.href = O + path)))
  // inside numbered patches every folder repeats latest's tree: crawl them, index latest/pbe
  if (/^\d/.test(ch) && sub.length) meta('robots', 'noindex,follow')
  // the site at the root, the trail back to it everywhere else
  let p = '/'
  const items = [{ name: SITE, item: `${O}/` }, ...segs.map((s, i) => ({ name: !i && ch ? `LoL ${chan}` : names[i], item: O + (p += `${s}/`) }))]
  const ld = document.createElement('script')
  ld.type = 'application/ld+json'
  ld.text = JSON.stringify(
    segs.length
      ? { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, ...x })) }
      : { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE, alternateName: 'CDragon RAW', url: `${O}/`, publisher: { '@type': 'Organization', name: 'CommunityDragon', url: 'https://explore.communitydragon.org/' } },
  )
  head.append(ld)
}

// --- ads: after the page is usable. The ad script starts with a long task (0.7s on a laptop, more on
// a phone), so it waits for a pause: 2.5s with nothing scrolled, touched, clicked or typed (8s if
// the visitor has not started yet). A first scroll is usually the start of several, so a fixed
// delay after it put the task in the middle of them. (Auto ads: there are no slots to watch for.)
{
  const ads = () => {
    const s = document.createElement('script')
    s.async = true
    s.crossOrigin = 'anonymous'
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9244612115606151'
    document.head.append(s)
  }
  // capture: #sc's scroll (html.edge) does not bubble
  const on = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']
  let t = 0
  const go = () => {
    for (const e of on) removeEventListener(e, busy, true)
    // not every browser has it
    ;(window.requestIdleCallback as typeof requestIdleCallback | undefined) ? requestIdleCallback(ads, { timeout: 2000 }) : ads()
  }
  const busy = () => {
    clearTimeout(t)
    t = setTimeout(go, 2500)
  }
  addEventListener('load', () => {
    for (const e of on) addEventListener(e, busy, { capture: true, passive: true })
    t = setTimeout(go, 8000)
  })
}
