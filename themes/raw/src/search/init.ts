// Wiring, once: the stylesheet, the fields and their options (the hero's, and the nav panel's copy),
// the keys, the result list's buttons and the Display menu, then the search the way it was when
// coming back from a result.
import { $ } from '../lib/dom.ts'
import { touch } from './util.ts'
import { S, bind, ctx, input, key, mw, nq, q, sr } from './state.ts'
import { setPatch, setRegex, setScope, slide } from './controls.ts'
import { load, run } from './worker-client.ts'
import { clear } from './status.ts'
import { menu, options } from './results-head.ts'
import { draw } from './draw.ts'
import { near } from './observe.ts'
import type { SearchContext } from '../shared/search-context.ts'
import css from './search.css?inline'

/** Wires the search to the page; c is what the page hands it (search-launcher/context.ts). */
export function init(c: SearchContext) {
  bind(c)
  S.patch = c.patch
  if (!c.dir) S.scope = 'g'
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  // the download / indexing progress, in words beside the bar along each field
  for (const i of [q, nq])
    i.insertAdjacentHTML('afterend', '<span class="st" aria-hidden="true"></span>')
  // thumbnails fade in once loaded instead of popping in
  for (const t of ['load', 'error'])
    sr.addEventListener(
      t,
      (e: Event) =>
        (e.target as Element).matches?.('img.ic') && (e.target as Element).classList.add('ld'),
      true,
    )

  // The nav panel holds a copy of the options under the hero search.
  const np = $('#np')
  np.append($('#sw .so').cloneNode(true))
  for (const el of [$('#sw'), np]) {
    el.addEventListener('click', e => {
      const b = (e.target as Element).closest<HTMLElement>('button[data-s],button[data-p],.rx')
      if (!b) return
      if (b.dataset.s) setScope(b.dataset.s)
      else if (b.dataset.p) setPatch(b.dataset.p)
      else setRegex(!S.regex)
      // a tap on a phone leaves the keyboard as it was (open while typing, shut over results)
      if (!touch()) (el === np ? nq : q).focus()
    })
  }
  // Keep focus in the input while using its options: tapping a pill must not blur
  // the input first, or the options fold away under the finger before the tap lands.
  np.onpointerdown = $('#sw .sf').onpointerdown = e =>
    (e.target as Element).closest('button') && e.preventDefault()
  // The nav groups are only laid out once the nav search shows, so place their pills then.
  mw.addEventListener('pointerenter', slide)
  mw.addEventListener('focusin', slide)
  document.fonts?.ready.then(slide)
  mw.addEventListener('focusin', () => mw.classList.add('on'))
  mw.addEventListener(
    'focusout',
    e => mw.contains(e.relatedTarget as Node | null) || mw.classList.remove('on'),
  )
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
        setRegex(!S.regex)
      } else if (e.altKey && e.code === 'KeyL' && ctx.dir) {
        e.preventDefault()
        setScope(S.scope === 'l' ? 'g' : 'l')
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
      it[
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? it.length - 1
            : (i + (e.key === 'ArrowDown' ? 1 : it.length - 1)) % it.length
      ].focus()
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
      S.refocus = !e.detail
      if (b.matches('.gl')) return setScope('g')
      S.all = key()
      run(0)
    } else if (b.matches('#sv>.tb'))
      menu(!(b.parentNode as Element).classList.contains('on'), !e.detail) // from the keyboard: into the menu
    else if (b.dataset.v) {
      S.view = b.dataset.v
      try {
        localStorage.sv = S.view
      } catch {}
      options()
      if (S.res) draw()
    } else if (b.dataset.n) {
      S.limit = +b.dataset.n
      try {
        localStorage.sn = S.limit
      } catch {}
      options()
      run(0)
    }
  }
  addEventListener('pointerdown', e => (e.target as Element).closest?.('#sv') || menu(false))
  // opened with the mouse, then tabbed away: the menu goes with the focus
  sr.addEventListener(
    'focusout',
    e => e.relatedTarget && !(e.relatedTarget as Element).closest('#sv') && menu(false),
  )

  // Back from a result: put the search back the way it was.
  const h = history.state
  if (h?.q) {
    q.value = nq.value = h.q
    if (h.p) setPatch(h.p, false)
    S.scope = h.s || S.scope
    S.regex = !!h.rx
  }
  setScope(S.scope, false)
  setRegex(S.regex, false)
  if (q.value.trim()) run(0)
  else if (document.activeElement === q || document.activeElement === nq) load()
}
