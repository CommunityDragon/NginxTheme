// The results, drawn into the page as plain text (observe.ts dresses the rows on screen).
import { escapeHtml } from '../lib/icons.ts'
import { BLOCK, SET, SLICE } from './constants.ts'
import { href, later, safe } from './util.ts'
import { S, sr } from './state.ts'
import type { Part } from './state.ts'
import { status } from './status.ts'
import { blocks, dress, sets, watch } from './observe.ts'

/**
 * Every result, as plain text in blocks the browser skips while off screen
 * (blocks of 100 rows, 20 to an outer block). Drawn a slice per task, so even
 * hundreds of thousands of rows never freeze typing or scrolling; find in page
 * sees each block as soon as it is in.
 */
export function draw() {
  const my = ++S.job
  const T = S.res!.res
  const rl = list(`rl v${S.view}`)
  watch()
  if (!S.res!.n) return
  const rowH = S.view === 'f' || matchMedia('(max-width:640px)').matches ? 52 : 38
  const pre = `/${S.res!.patch}/`
  const N = T.length
  let pos = 0 // the next line of T
  let done = 0
  let set: Part | null = null
  let setN = 0
  let setPx = 0
  let lastD: string | null = null
  let dE = ''
  let dH = ''
  /** How many lines from `at` are directly in folder d. */
  const count = (d: string, at: number) => {
    let c = 0
    while (at < N && T.startsWith(d, at)) {
      const e = T.indexOf('\n', at)
      const end = e < 0 ? N : e
      const sl = T.indexOf('/', at + d.length)
      if (sl >= 0 && sl < end) break
      c++
      at = end + 1
    }
    return c
  }
  const block = () => {
    let h = ''
    let px = 0
    for (let k = 0; k < BLOCK && pos < N; k++, done++) {
      const e = T.indexOf('\n', pos)
      const p = T.slice(pos, e < 0 ? N : e)
      const at = pos
      pos = e < 0 ? N : e + 1
      const cut = p.lastIndexOf('/') + 1
      const d = p.slice(0, cut)
      if (d !== lastD) {
        lastD = d
        dE = safe(d)
        dH = pre + href(d)
        if (S.view === 'g') {
          h += `<a class="gh" href="${dH}"><span>${d ? dE : escapeHtml(S.res!.patch)}</span><small>${count(d, at).toLocaleString()}</small></a>`
          px += 44
        }
      }
      const name = safe(p.slice(cut))
      const u = dH + href(p.slice(cut))
      h +=
        S.view === 'g'
          ? `<a class="r" href="${u}"><span>${name}</span></a>`
          : S.view === 'f'
            ? `<a class="r" href="${u}"><span class="p">${dE}<span>${name}</span></span></a>`
            : `<a class="r" href="${u}"><span>${name}</span><span class="d">‎${dE}‎</span></a>`
      px += rowH
    }
    // An outer block is filled off the page and goes in whole, so the page only
    // changes every SET blocks; the first goes in at once, being on screen.
    if (!set || setN === SET) {
      set = document.createElement('div')
      set.className = 'bs'
      setN = setPx = 0
      if (!rl.firstChild) put()
    }
    set.insertAdjacentHTML(
      'beforeend',
      `<div class="bk" style="contain-intrinsic-size:auto ${px}px">${h}</div>`,
    )
    set.style.containIntrinsicSize = `auto ${(setPx += px)}px`
    if (++setN === SET || pos >= N) put()
    else if (set.on) blocks.observe(set.lastChild as Element)
  }
  const put = () => {
    if (!set!.isConnected) rl.append(set!), sets.observe(set!)
    else if (set!.on) blocks.observe(set!.lastChild as Element)
  }
  const step = () => {
    if (my !== S.job) return
    const t = performance.now()
    do block()
    while (pos < N && performance.now() - t < SLICE)
    // how far the drawing is, on the bar along the field (it only shows if this takes a while)
    const was = S.drawn
    S.drawn = pos < N ? done / S.res!.n : 1
    if (S.drawn < 1 || was < 1) status()
    if (pos < N) later(step)
  }
  S.drawT = performance.now()
  step()
  // The first screenful goes in complete, so nothing on it changes once it shows.
  const bk = rl.querySelector('.bk')
  let k = Math.min(BLOCK, Math.ceil((innerHeight || 900) / 34) + 4)
  for (const r of bk ? (bk.children as HTMLCollectionOf<Part>) : []) {
    if (k-- <= 0) break
    dress(r)
  }
}

/** A fresh, empty result list. Swapping the old one out is far cheaper than emptying it. */
export function list(cls = 'rl') {
  const rl = document.createElement('div')
  rl.className = cls
  sr.lastChild!.replaceWith(rl)
  return rl
}
