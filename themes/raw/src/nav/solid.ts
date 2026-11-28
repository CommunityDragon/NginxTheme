// The nav: blur as soon as anything scrolls under it; the mini search once the
// hero search is behind it; page colours once the page (not the art) is behind
// it. In light mode the page is a sheet whose top edge sits --st above <main>.
import { $ } from '../lib/dom.ts'
import { navBar, rootElement } from '../lib/context.ts'

let sheet: HTMLElement
/** Sets the nav's looks for where the page is now; also run when the theme or the phone menu changes. */
export const solid = () => {
  const h = navBar.offsetHeight
  const top =
    sheet.getBoundingClientRect().top +
    (parseFloat(getComputedStyle(sheet).getPropertyValue('--st')) || 0)
  // the open phone menu scrolls under the bar too: it keeps the blur (never a tint)
  navBar.classList.toggle('blur', scrollY > 0 || rootElement.classList.contains('mo'))
  navBar.classList.toggle('ms', $('#sb').getBoundingClientRect().bottom <= h)
  navBar.classList.toggle('solid', top <= h / 2 || rootElement.classList.contains('mo'))
  // pinned column names: their panel colour covers what went under them
  // (styles/listing/panel.css .stk)
  const th = $('#list thead') as HTMLElement | null
  th?.classList.toggle('stk', th.getBoundingClientRect().top <= h + 1)
}

/** Keeps the nav's looks up to date as the page scrolls. */
export function initNavSolid() {
  sheet = $('main')
  addEventListener('scroll', solid, { passive: true })
  solid()
}
