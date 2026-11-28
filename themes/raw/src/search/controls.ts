// The options: the patch, the scope (this folder or the whole patch) and regex, each a pill in the
// hero's options and the nav panel's copy, which a sliding pill marks.
import { $$ } from '../lib/dom.ts'
import { S, ctx, local, nq, q } from './state.ts'
import { load, run } from './worker-client.ts'

export function setPatch(p: string, go = true) {
  S.patch = p
  for (const b of $$('.pt [data-p]')) b.classList.toggle('on', b.dataset.p === p)
  slide()
  placeholder()
  if (go) {
    load()
    run(0)
  }
}

export function setScope(s: string, go = true) {
  S.scope = s
  for (const b of $$('.sc [data-s]')) b.classList.toggle('on', b.dataset.s === s)
  slide()
  placeholder()
  if (go) run(0)
}

export function setRegex(on: boolean, go = true) {
  S.regex = on
  for (const b of $$('.so .rx')) {
    b.classList.toggle('on', on)
    b.setAttribute('aria-pressed', on)
  }
  if (go) run(0)
}

/** Move each group's sliding pill under its selected option. */
export function slide() {
  for (const g of $$('.sc,.pt')) {
    const b = g.querySelector<HTMLElement>('.on')
    if (!b?.offsetWidth) continue
    g.style.setProperty('--ix', `${b.offsetLeft}px`)
    g.style.setProperty('--iw', `${b.offsetWidth}px`)
    g.classList.add('sl')
  }
}

function placeholder() {
  q.placeholder = nq.placeholder = `Search in ${local() ? ctx.dir.split('/').pop() : S.patch}`
}
