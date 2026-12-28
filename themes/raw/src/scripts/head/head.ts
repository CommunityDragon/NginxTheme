// The boot script, inlined in <head> so it runs before the first paint. It puts on <html> every
// class the first paint depends on (the theme, the page kind, the platform), so nothing flashes
// or jumps once the page code runs. The classes: is-mac, is-dark-theme, is-home-page, is-hero-seen
// and is-iphone-safari.
const root = document.documentElement;

// The theme chosen with the theme button (page/nav/theme-toggle.ts): 'd' dark, 'l' light, unset to
// follow the system.
let savedTheme: string | undefined;

try {
  savedTheme = localStorage.t;
} catch {}

// The search shortcut as this keyboard writes it (parts/nav-search.css: kbd.shortcut-hint).
if (/Mac|iP/.test(navigator.platform)) {
  root.classList.add("is-mac");
}

if (savedTheme ? savedTheme === "d" : !matchMedia("(prefers-color-scheme:light)").matches) {
  root.classList.add("is-dark-theme");
}

// the home page of either edition (shared/edition.ts)
if (/^\/(cn\/?)?$/.test(location.pathname)) {
  root.classList.add("is-home-page");
}

// The hero fades in once per tab: on later trips back home it is just there, no flash of black.
try {
  if (sessionStorage.hi) {
    root.classList.add("is-hero-seen");
  } else {
    sessionStorage.hi = 1;
  }
} catch {}

// iOS Safari ignores user-scalable=no; turning down its own pinch gesture is what stops the zoom.
for (const eventName of ["gesturestart", "gesturechange", "gestureend"]) {
  document.addEventListener(eventName, (event) => event.preventDefault(), { passive: false });
}

// iPhone Safari 26+, in the browser (not as a home-screen app): parts/nav.css
// (html.is-iphone-safari) keeps the window's scroll native and lays the nav out so its blur reaches
// behind the status bar (#nav-edge-outer, #nav-edge-sticky, #nav-edge-inner).
// page/nav/iphone-keyboard-fix.ts works around a bug of that Safari on the same pages.
{
  const userAgent = navigator.userAgent;
  const safariVersion = Number(/Version\/(\d+)/.exec(userAgent)?.[1] ?? 0);
  if (
    /iPhone|iPod/.test(userAgent) &&
    /Safari\//.test(userAgent) &&
    safariVersion >= 26 &&
    !(matchMedia("(display-mode:standalone)").matches || navigator.standalone)
  ) {
    root.classList.add("is-iphone-safari");
  }
}
