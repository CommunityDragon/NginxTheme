// Phones: the menu button opens a full-screen sheet under the nav instead of the
// desktop dropdowns: games, projects, community links, this page and the theme, with
// Support us at the bottom. Built on the first tap, from the desktop menus' links.
import { escapeHtml } from '../lib/icons.ts'
import { $ } from '../lib/dom.ts'
import { navBar, rootElement } from '../lib/context.ts'
import { phone } from './phone.ts'
import { solid } from './solid.ts'
import { setTheme } from './theme.ts'

/**
 * Opens the sheet (on), closes it, or with no on switches it; kb: from the keyboard, so the focus
 * goes into the sheet or back to the button; quick: closes it at once, with no fade. Does nothing
 * before initPhoneSheet().
 */
export let menu: (on?: boolean, kb?: boolean, quick?: boolean) => void = () => {}
/** Closes the nav's dropdowns (menus.ts) as the sheet opens; menus.ts sets it. */
let shutMenus = () => {}
export const setShutMenus = (f: () => void) => (shutMenus = f)

/** Sets up the menu button's sheet; the sheet itself is built on the first open. */
export function initPhoneSheet() {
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
    box.append(
      sr,
      sec('Games', 'mgm', kids('#gpop')),
      sec('Projects', 'mpj', kids('#ppop')),
      sec('Community', 'mlk', lk),
      sec('This page', 'mpg', [...pg.children]),
      ft,
    )
    mm.append(box)
    ;(navBar.closest('#nvo') || navBar).after(mm)
    for (const el of mm.querySelectorAll('[id]')) el.removeAttribute('id')
    const th = mm.querySelectorAll<HTMLButtonElement>('.mth button')
    const mark = () =>
      th.forEach(b =>
        b.setAttribute(
          'aria-pressed',
          String((b.dataset.t === 'd') === rootElement.classList.contains('dark')),
        ),
      )
    // the theme can change while the sheet is closed (the system, another tab): read it on each open
    sync = () => {
      mark()
      const m = /^(Search in )(.+)$/.exec($<HTMLInputElement>('#q').placeholder)
      ;(sr.lastChild as Element).innerHTML = m
        ? `${m[1]}<b>${escapeHtml(m[2])}</b>`
        : escapeHtml($<HTMLInputElement>('#q').placeholder || 'Search')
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
  menu = (on = !rootElement.classList.contains('mo'), kb, quick) => {
    if (on === rootElement.classList.contains('mo')) return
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
      rootElement.classList.add('mo')
      if (kb) mm.querySelector<HTMLElement>('a[href],button')?.focus()
    } else {
      if (quick) {
        rootElement.classList.add('mmq')
        mm.hidden = true
        requestAnimationFrame(() =>
          requestAnimationFrame(() => rootElement.classList.remove('mmq')),
        )
      } else tHide = setTimeout(() => (mm.hidden = true), 250)
      rootElement.classList.remove('mo')
      if (kb) pj.focus()
    }
    solid()
  }
  // only the phone's icon-only button needs a name of its own; on desktop it reads "Projects"
  const named = () =>
    phone.matches
      ? pj.setAttribute('aria-label', rootElement.classList.contains('mo') ? 'Close menu' : 'Menu')
      : pj.removeAttribute('aria-label')
  named()
  addEventListener(
    'keydown',
    e => e.key === 'Escape' && rootElement.classList.contains('mo') && menu(false, true),
  )
  phone.addEventListener('change', () => {
    phone.matches || menu(false)
    named()
  })
}
