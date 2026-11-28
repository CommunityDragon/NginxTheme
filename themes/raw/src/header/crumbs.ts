// The crumbs: "/latest/game/assets/" -> [• latest 16.23 v] › game › assets
// Always one line. When the path doesn't fit, folders fold into a "…" menu from the
// left (the parent goes last), and a current folder too long for what's left ends in
// an ellipsis (full name in its title).
import { escapeHtml } from '../lib/icons.ts'
import { $ } from '../lib/dom.ts'
import { safeDecode } from '../lib/text.ts'
import { readCache } from '../lib/cache.ts'
import { isPatchName, pathSegments } from '../lib/context.ts'

const chev = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>'
const sep = '<svg class="sp" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>'

/**
 * Writes the crumbs into the card's h1 and keeps them to one line. Gives the h1, and refit(),
 * which fits them again on the next frame; refit(true) also when the width is the same, for
 * new text in them.
 */
export function initCrumbs() {
  let crumbs = pathSegments.length ? '' : '<span class="sg cur">All patches</span>'
  pathSegments.forEach((s, i) => {
    const href = `/${pathSegments.slice(0, i + 1).join('/')}/`
    const name = escapeHtml(safeDecode(s))
    if (i === 0 && isPatchName(s)) {
      const dot =
        s === 'latest'
          ? '<span class="dot"></span>'
          : s === 'pbe'
            ? '<span class="dot pbe"></span>'
            : ''
      // the version an alias points at: the last one known (any age) from the start, or room kept for
      // it, so the crumbs do not move when it comes in (version/alias-pill.ts)
      const alias = s === 'latest' || s === 'pbe'
      const last = alias && readCache(`m:${s}`, Infinity)?.v
      const pv = last
        ? `<i id="pv">${escapeHtml(last.split('.').slice(0, 2).join('.'))}</i>`
        : `<i id="pv"${alias ? ' class="wt">00.00' : '>'}</i>`
      crumbs += `<span class="pp"><a href="${href}">${dot}${escapeHtml(s)}${pv}</a><span class="pc">${chev}<select id="ps" aria-label="Switch patch"><option>${escapeHtml(s)}</option></select></span></span>`
    } else if (i === 0) crumbs += '<a class="sg" href="/">RAW</a>'
    if (!i && pathSegments.length > 1)
      crumbs += `<span id="cx" hidden>${sep}<button class="sg" type="button" aria-label="Show hidden folders" aria-expanded="false">…</button><span class="popv" role="menu"></span></span>`
    if (i === 0 && isPatchName(s)) return
    crumbs +=
      i === pathSegments.length - 1
        ? `<span class="cr">${sep}<span class="sg cur" title="${name}">${name}</span></span>`
        : `<span class="fd">${sep}<a class="sg" href="${href}" title="${name}">${name}</a></span>`
  })
  const h1 = $('#card h1')
  h1.innerHTML = crumbs
  const cx = $('#cx') as HTMLElement | null
  const cur = h1.querySelector('.cur')
  let fw = -1
  const fit = (force?: boolean) => {
    if (!cx) return
    // the same width and text fit the same: nothing to undo and redo
    if (h1.clientWidth === fw && force !== true) return
    fw = h1.clientWidth
    const fds = h1.querySelectorAll<HTMLElement>('.fd')
    fds.forEach(f => (f.hidden = false))
    cx.hidden = true
    h1.classList.add('ms')
    let n = 0
    if (h1.scrollWidth > h1.clientWidth + 1) {
      cx.hidden = false
      while (n < fds.length && h1.scrollWidth > h1.clientWidth + 1) fds[n++].hidden = true
    }
    h1.classList.remove('ms')
    ;(cx.lastChild as HTMLElement).style.setProperty('--ind', n > 5 ? '10px' : '16px')
    ;(cx.lastChild as Element).innerHTML =
      [...fds]
        .slice(0, n)
        .map(
          (f, d) =>
            `<a role="menuitem" href="${(f.lastChild as Element).getAttribute('href')}" style="--d:${d}"><i class="ic fo"></i><span>${(f.lastChild as Element).innerHTML}</span></a>`,
        )
        .join('') +
      // touch has no title tooltip: a cut-off current folder is spelled out at the end
      (cur && cur.scrollWidth > cur.clientWidth
        ? `<span class="ns" style="--d:${n}"><i class="ic fo"></i><span>${cur.innerHTML}</span></span>`
        : '')
    shut()
  }
  const shut = () =>
    cx && (cx.classList.remove('on'), cx.children[1].setAttribute('aria-expanded', 'false'))
  // fit() measures, so it waits for the next frame: called here it would lay out the whole page (the
  // table not yet enhanced) only for the table code, which runs after initCrumbs(), to undo it
  let raf = 0
  let forced = false
  const refit = (force?: boolean) => {
    forced ||= force === true
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(() => {
      const f = forced
      forced = false
      fit(f)
    })
  }
  if (cx) {
    const btn = cx.children[1] as HTMLElement
    const pop = cx.lastChild as HTMLElement
    btn.onclick = () => {
      if (cx.classList.contains('on')) return shut()
      cx.classList.add('on')
      btn.setAttribute('aria-expanded', 'true')
      // under the "…", kept inside the column
      pop.style.left = `${Math.max(0, Math.min(btn.offsetLeft - 6, h1.clientWidth - pop.offsetWidth))}px`
    }
    addEventListener('pointerdown', e => cx.contains(e.target as Node) || shut())
    addEventListener(
      'keydown',
      e => e.key === 'Escape' && cx.classList.contains('on') && (shut(), btn.focus()),
    )
    new ResizeObserver(() => refit()).observe(h1)
    if (document.fonts?.status === 'loading') document.fonts.ready.then(() => refit(true))
  }
  refit()
  return { h1, refit }
}
