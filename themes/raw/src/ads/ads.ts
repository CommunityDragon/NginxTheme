// Ads: after the page is usable. The ad script starts with a long task (0.7s on a laptop, more on
// a phone), so it waits for a pause: 2.5s with nothing scrolled, touched, clicked or typed (8s if
// the visitor has not started yet). A first scroll is usually the start of several, so a fixed
// delay after it put the task in the middle of them. (Auto ads: there are no slots to watch for.)

/** Loads the ad script once the page has loaded and the visitor pauses. */
export function initAds() {
  const ads = () => {
    const s = document.createElement('script')
    s.async = true
    s.crossOrigin = 'anonymous'
    s.src =
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9244612115606151'
    document.head.append(s)
  }
  // capture: #sc's scroll (html.edge) does not bubble
  const on = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']
  let t = 0
  const go = () => {
    for (const e of on)
      removeEventListener(e, busy, true)
      // not every browser has it
    ;(window.requestIdleCallback as typeof requestIdleCallback | undefined)
      ? requestIdleCallback(ads, { timeout: 2000 })
      : ads()
  }
  const busy = () => {
    clearTimeout(t)
    t = setTimeout(go, 2500)
  }
  addEventListener('load', () => {
    for (const e of on) addEventListener(e, busy, { capture: true, passive: true })
    t = setTimeout(go, 8000)
  })
}
