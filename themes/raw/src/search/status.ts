// Clearing the search, and the progress along its fields.
import { $, $$ } from '../lib/dom.ts'
import { S, main, nq, progress, q, sr, text } from './state.ts'
import type { Progress } from './state.ts'
import { watch } from './observe.ts'

export function clear(empty = true) {
  clearTimeout(S.timer)
  S.seq++
  S.sent = ''
  S.pend = false
  S.drawn = 1
  main.classList.remove('wait')
  if (empty) q.value = nq.value = ''
  if (main.classList.contains('srch')) {
    main.classList.add('back')
    setTimeout(() => main.classList.remove('back'), 250)
  }
  clearTimeout(S.inT)
  S.inT = 0
  sr.classList.remove('in')
  $('#qx').hidden = !q.value
  S.res = null
  S.all = ''
  S.job++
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
export function status() {
  const s: Progress | { phase?: never } = progress[S.patch] || {}
  const mb = (n: number) => (n / 1e6).toFixed(0)
  const dl = s.phase === 'dl'
  const sweep = !dl && (s.phase === 'build' || (S.pend && !!text()))
  const on = dl || sweep || S.drawn < 1
  const f = dl ? (s.total ? Math.max(0.04, s.got / s.total) : 0.04) : sweep ? 1 : S.drawn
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
  const words = dl
    ? `${mb(s.got)}${s.total ? ` / ${mb(s.total)}` : ''} MB`
    : s.phase === 'build'
      ? 'Indexing…'
      : ''
  for (const st of $$('.st')) {
    st.textContent = words
    st.title = dl ? `Downloading the ${S.patch} file list, once per patch` : ''
  }
  sr.setAttribute('aria-busy', on)
}
