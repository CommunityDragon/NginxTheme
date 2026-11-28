// Inlined at the end of every listing. Sets up the nav (nav/), the card's header (header/), the
// patch versions (version/) and the listing (listing/), then the search's scope in the search
// fields, shows the page, and loads the search once the page is idle, with the keyboard shortcuts.
// Then the folder's search metadata, and the ads once the visitor pauses. No framework.
import { esc } from './lib/icons.ts'
import { $ } from './lib/dom.ts'
import { dec } from './lib/text.ts'
import { cache, cached, HOUR } from './lib/cache.ts'
import { getJSON, type Listing } from './lib/net.ts'
import { isPatch, nav, patch, path, root, segs } from './lib/context.ts'
import { sortPatches } from './lib/patches.ts'
import { armRevealFallback } from './boot/ready-fallback.ts'
import { initNavSolid } from './nav/solid.ts'
import { initEdge } from './nav/edge.ts'
import { initPhoneSheet } from './nav/phone-sheet.ts'
import { initMenus } from './nav/menus.ts'
import { initThemeToggle } from './nav/theme.ts'
import { initToolbar } from './header/toolbar.ts'
import { initCrumbs } from './header/crumbs.ts'
import { initAliasPill } from './version/alias-pill.ts'
import { initGamesMenu } from './version/games-menu.ts'
import { initPatchSwitcher } from './version/patch-switcher.ts'
import { initListing } from './listing/index.ts'
import type { SearchContext } from './shared/search-context.ts'

armRevealFallback()
initNavSolid()
initEdge()
initPhoneSheet()
initMenus()
initThemeToggle()
initToolbar()
const { h1, refit } = initCrumbs()
initAliasPill(refit)
initGamesMenu()
initPatchSwitcher()
const { table, count } = initListing(h1)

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
