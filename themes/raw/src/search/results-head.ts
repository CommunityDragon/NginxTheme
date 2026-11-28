// The results' card: its header (the count, the Display menu and the way back to the folder), and
// the one message it shows when there is nothing to list.
import { $ } from '../lib/dom.ts'
import { LIMITS, SLIDERS, VIEWS, X } from './constants.ts'
import { S, main, mw, nq, sr } from './state.ts'
import { list } from './draw.ts'
import { watch } from './observe.ts'

/**
 * The results header; it takes the page over from the folder the first time.
 * kind: 'err' (in red) or 'none' (nothing found: the card says so, the heading
 * is only read out).
 */
export function head(html: string, kind = '') {
  const first = sr.hidden
  if (first) {
    sr.classList.add('in')
    clearTimeout(S.inT)
    S.inT = setTimeout(() => sr.classList.remove('in'), 250)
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
    const tray =
      mw.classList.contains('on') && np.offsetHeight
        ? mw.getBoundingClientRect().top + np.offsetTop + np.offsetHeight
        : 0
    const top =
      sr.getBoundingClientRect().top +
      y -
      Math.max($('#nav>.w').getBoundingClientRect().bottom, tray) -
      8
    if (y > top) scrollTo({ top })
  }
}

/** Nothing to list (no match, or an error): one message, on the same card as the results. */
export function empty(msg: string, more = '', err = false) {
  S.job++
  S.drawn = 1
  watch()
  list(`rl ne${err ? ' er' : ''}`).innerHTML =
    `<div class="no"><p>${msg}</p>${more && `<p>${more}</p>`}</div>`
}

/** The Display menu: how paths read, and how many results to draw. */
export function options() {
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
    const on = b.dataset.v ? b.dataset.v === S.view : +b.dataset.n! === S.limit
    b.classList.toggle('on', on)
    b.setAttribute('aria-checked', on)
  }
}

/** Open or close the Display menu (focus: onto its checked item); returns whether it was open. */
export function menu(open: boolean, focus?: boolean) {
  const sv = $('#sv') as HTMLElement | null
  if (!sv) return false
  const was = sv.classList.contains('on')
  sv.classList.toggle('on', open)
  ;(sv.firstChild as Element).setAttribute('aria-expanded', open)
  if (open && focus) sv.querySelector<HTMLElement>('.popv .on')?.focus()
  return was && !open
}
