// The games menu's LoL line (.gv: the dropdown's and the sheet's): what latest and pbe point at. The
// last one known is there from the start, so no text arrives under the finger; it is checked while
// the page is idle (or as soon as a finger heads for the menu), and a changed one fades in. Each
// half is a no-wrap span, so a narrow tile breaks the line at the dot, never inside "Latest 16.23";
// the sheet keeps room for two lines (styles/phone/menu.css), so the tile never grows under the
// finger.
import { short, versionOf } from './version-of.ts'

/** Fills the games menu's LoL line, from the last one known and then from the patches. */
export function initGamesMenu() {
  const put = (el: Element, s: string) =>
    el.replaceChildren(
      ...s.split(' · ').flatMap((t, i) => {
        const b = document.createElement('span')
        b.textContent = t
        return i ? [' · ', b] : [b]
      }),
    )
  const fill = (s: string) => {
    for (const el of document.querySelectorAll('.gv')) {
      if (el.textContent === s) continue
      put(el, s)
      if (!matchMedia('(prefers-reduced-motion:reduce)').matches)
        el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
    }
  }
  try {
    if (localStorage.gv) for (const el of document.querySelectorAll('.gv')) put(el, localStorage.gv)
  } catch {}
  let started: Promise<void> | undefined
  const load = () =>
    (started ??= Promise.all(['latest', 'pbe'].map(versionOf)).then(([l, p]) => {
      if (!l || !p) return
      const s = `Latest ${short(l.v)} · PBE ${short(p.v)}`
      try {
        localStorage.gv = s
      } catch {}
      fill(s)
    }))
  ;(window.requestIdleCallback || setTimeout)(load)
  for (const b of document.querySelectorAll('#gm,#pj'))
    b.addEventListener('pointerdown', load, { once: true, passive: true })
}
