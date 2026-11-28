// iPhone Safari 26.0 (html.edge): once a keyboard has been up, Safari keeps the visual
// viewport G px (some 20) shorter than the layout viewport whenever its own bar is small, and then
// draws everything fixed or sticky too high: by as much as the page has moved down since it last
// turned, up to that difference, and back again on the way up (WebKit 297779; only restarting
// Safari clears it). The bar therefore hangs from the bottom of the layout viewport (#nvo,
// styles/nav/bar.css): as Safari's bar shrinks, that bottom goes down by as much as Safari takes
// the bar up, with no script in between. What is left to do here is to tell #nvo how far down that
// is (--k): min(G, up + e), where e is how far Safari's bar is out (100lvh - innerHeight) and up is
// how far Safari draws fixed boxes too high, counted from the scroll alone (visualViewport.offsetTop
// is no measure of it) and led by one step of the scroll once two go the same way (a first step of
// 3px or more by 1px only), as what is set here reaches the screen a frame or more late. G is read
// whenever the difference shows (it is 100lvh - visualViewport.height then) and kept in
// sessionStorage by width, as the stale keyboard outlives the page; a tab that turns out to have
// none (no difference with Safari's bar further in than G) gives it up. With no G (any healthy
// Safari), an open keyboard or a zoomed page nothing is set at all. Same as explore's main.ts.
import { $ } from '../lib/dom.ts'
import { rootElement } from '../lib/context.ts'

/** Starts the fix on iPhone Safari 26.0 (html.edge); does nothing anywhere else. */
export function initEdge() {
  const nvo = $('#nvo') as HTMLElement | null
  const vv = window.visualViewport
  if (rootElement.classList.contains('edge') && nvo && vv) {
    const F = 1000 / 60 // a frame, ms
    let L = 0 // 100lvh, read again whenever the looks start: Safari can lay a page out before its own bars are in place
    let up = 0 // how far Safari draws fixed boxes too high, px
    let set = 0 // what #nvo has now
    let py = scrollY // the frame before: the scroll,
    let pg = 0 // the difference,
    let pd = 0 // the scroll's step
    let pt = 0 // and its time
    let gw = 0 // the width G belongs to (a turned phone has its own),
    let G = 0 // and G
    let run = 0 // frames still to look at
    let raf = 0 // the next frame's look, once asked for
    let hold = 0 // the keyboard is still leaving until then
    const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
    const typing = () => {
      const e = document.activeElement
      return (
        !!e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || (e as HTMLElement).isContentEditable)
      )
    }
    const keep = (v: number) => {
      G = v
      try {
        sessionStorage.setItem('navg' + gw, '' + v)
      } catch {}
    }
    const pin = () => {
      const t = performance.now()
      const m = (t - pt) / F // frames since the last look
      if (m < 0.4) return // this frame has had its look
      const n = !run && pt ? 1 : m // the looks had stopped: what is new came in the frame before
      const y = scrollY
      const q = Math.abs(vv.scale - 1) > 0.01 || typing() || t < hold // nothing to go by
      const g = q ? 0 : innerHeight - vv.height
      const dy = y - py
      if (!run) L = nvo.getBoundingClientRect().height + set
      if (innerWidth !== gw) {
        gw = innerWidth
        G = 0
        try {
          G = Number(sessionStorage.getItem('navg' + gw)) || 0
        } catch {}
      }
      const e = L - innerHeight
      let c = 0
      if (g > 0.5 && g < 60) {
        if (Math.abs(g + e - G) > 0.25) keep(g + e)
        up = cl(up + dy, 0, g)
        // the scroll's step once the one before went the same way; a first one of 3px a frame or
        // more leads by 1px only, all a lead may cost when the finger turns right after it
        c = cl(
          up + (n < 4 ? (dy * pd > 0 ? dy / n : Math.abs(dy) >= 3 * n ? Math.sign(dy) : 0) : 0),
          0,
          g,
        )
      } else {
        up = 0
        if (!q && e < G - 1) keep(Math.max(e, 0))
      }
      c = q ? 0 : cl(Math.round((c + e) * devicePixelRatio) / devicePixelRatio, 0, G)
      run = dy || g !== pg ? 3 : Math.max(0, run - 1)
      py = y
      pg = g
      pd = m < 4 ? dy : 0 // in real frames, even when the looks had stopped
      pt = t
      if (c !== set) {
        set = c
        nvo.style.setProperty('--k', c + 'px')
      }
    }
    // looked at on every scroll and resize, and once a frame until three have brought nothing new
    const frame = () => {
      raf = 0
      pin()
      if (run) raf = requestAnimationFrame(frame)
    }
    const look = () => {
      pin()
      if (!raf) raf = requestAnimationFrame(frame)
    }
    addEventListener(
      'focusout',
      () => {
        hold = performance.now() + 600
        look()
      },
      true,
    )
    addEventListener('scroll', look, { passive: true })
    // (the window's own resize too: Safari's bar moves innerHeight alone while the difference shows)
    addEventListener('resize', look)
    vv.addEventListener('resize', look)
    vv.addEventListener('scroll', look)
    look()
  }
}
