// Loads the search dialog (search/search.ts, a chunk of its own) once the page is idle, or sooner
// when a search field is hovered or focused. And the ways to it: "/" and Ctrl/Cmd+K go to the
// search you can see and F to the filter, and the phone menu's Search row calls
// window.openRawSearch.
import { $ } from '../lib/dom.ts'
import { navBar, pathSegments } from '../lib/context.ts'
import type { SearchContext } from '../shared/search-context.ts'

/** Loads the search with ctx; table: the listing's (initListing), there being a filter with it. */
export function initSearchLoader(ctx: SearchContext, table: HTMLTableElement | null) {
  let mod: Promise<typeof import('../search/search.ts')> | undefined
  const search = () => (mod ||= import('../search/search.ts').then(m => (m.init(ctx), m)))
  ;(window.requestIdleCallback || setTimeout)(search)
  for (const el of [$('#sw'), $('#mw')]) {
    el.addEventListener('pointerenter', search, { once: true })
    el.addEventListener('focusin', search, { once: true })
  }
  // "/" goes to the search you can see: the hero one, or the nav one once the hero is gone.
  const focusSearch = () => {
    const n = $('#nq')
    if (navBar.classList.contains('ms') && n.offsetParent) return n.focus()
    if (navBar.classList.contains('ms')) scrollTo({ top: 0 })
    $('#q').focus()
  }
  // Search from anywhere, for the phone menu's Search row: called inside its tap, so iOS raises the
  // keyboard. The nav field where it shows; otherwise the hero one, the page put back at the top at
  // once (the closing sheet covers the jump), so the query stays in view over its results.
  window.openRawSearch = () => {
    search()
    const n = $('#nq')
    if (navBar.classList.contains('ms') && n.offsetParent) return n.focus()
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
    if (mw.classList.contains('on') || !navBar.classList.contains('ms')) return
    mw.classList.add('on')
    $('#nq').offsetParent ? $('#nq').focus() : focusSearch()
  })
  addEventListener('keydown', e => {
    const typing =
      /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) ||
      (e.target as HTMLElement).isContentEditable
    if (
      (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) ||
      (e.key === 'k' && (e.ctrlKey || e.metaKey))
    ) {
      e.preventDefault()
      focusSearch()
    } else if (
      e.key === 'f' &&
      !typing &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      table &&
      pathSegments.length
    ) {
      e.preventDefault()
      $('#fq').focus()
    }
  })
}
