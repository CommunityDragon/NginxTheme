// An answer from the worker, shown: an error, nothing found, or the count and the results.
import { escapeHtml } from '../lib/icons.ts'
import { S, input, local, main, sr, text, where } from './state.ts'
import type { Answer } from './state.ts'
import { status } from './status.ts'
import { empty, head } from './results-head.ts'
import { draw } from './draw.ts'

/** Shows the worker's answer r. */
export function show(r: Answer) {
  r.n ??= r.res.length // r.res: the paths, one per line
  S.res = { ...r, q: text(), regex: S.regex, patch: S.patch }
  S.pend = false
  main.classList.remove('wait')
  const n = r.total.toLocaleString()
  const w = escapeHtml(where())
  if (r.err) {
    head(escapeHtml(r.err), 'err')
    empty(escapeHtml(r.err), '', true)
  } else if (!r.total) {
    // one message, on the card; the heading says the same to a screen reader only
    head(`No files in ${w} match “${escapeHtml(S.res.q)}”`, 'none')
    empty(
      `Nothing in <b>${w.replace(/\//g, '/<wbr>')}</b> matches <code>${escapeHtml(S.res.q)}</code>.`,
      local() ? '<button type="button" class="btn gl">Search the whole patch</button>' : '',
    )
  } else {
    const more = r.capped || r.total > r.n
    const cap = more
      ? ` · showing the first ${r.n.toLocaleString()} <button type="button" class="sa">Show all${r.capped ? '' : ` ${n}`}</button>`
      : ''
    head(
      `<b>${n}${r.capped ? '+' : ''}</b> file${r.total === 1 ? '' : 's'} in <b>${w.replace(/\//g, '/<wbr>')}</b>${cap}`,
    )
    draw()
  }
  status()
  // The button pressed is gone with the old header or card: rather than dropping to the page,
  // focus goes on to what it asked for (the same button if it is back, the first result, or the
  // field), without scrolling. Only if focus was lost, so typing in the meantime is left alone.
  if (S.refocus) {
    S.refocus = false
    const a = document.activeElement
    if (!a || a === document.body || !a.isConnected)
      (sr.querySelector<HTMLElement>('.sh .sa,.rl .gl,.rl .r') || input()).focus({
        preventScroll: true,
      })
  }
}
