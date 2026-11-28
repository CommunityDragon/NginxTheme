// Runs in <head> before first paint: theme + page kind, so nothing flashes.
const d = document.documentElement
let t: string | undefined
try {
  t = localStorage.t
} catch {}
// the search shortcut as this keyboard writes it (styles/nav/mini-search.css: kbd.kk)
if (/Mac|iP/.test(navigator.platform)) d.classList.add('mac')
if (t ? t === 'd' : !matchMedia('(prefers-color-scheme:light)').matches) d.classList.add('dark')
if (location.pathname === '/') d.classList.add('home')
// The hero fades in once per tab: on later trips back home it is just there, no flash of black.
try {
  if (sessionStorage.hi) d.classList.add('seen')
  else sessionStorage.hi = 1
} catch {}
// iOS Safari ignores user-scalable=no; turning down its own pinch gesture is what stops the zoom.
for (const t of ['gesturestart', 'gesturechange', 'gestureend'])
  document.addEventListener(t, e => e.preventDefault(), { passive: false })
// iPhone Safari 26+, in the browser: styles/nav/bar.css (html.edge) keeps the window's scroll
// native and lays the nav out so its blur reaches behind the status bar (#nvx, #nvo, #nvw).
{
  const ua = navigator.userAgent
  const v = +(/Version\/(\d+)/.exec(ua)?.[1] ?? 0)
  if (
    /iPhone|iPod/.test(ua) &&
    /Safari\//.test(ua) &&
    v >= 26 &&
    !(matchMedia('(display-mode:standalone)').matches || navigator.standalone)
  ) {
    d.classList.add('edge')
  }
}
