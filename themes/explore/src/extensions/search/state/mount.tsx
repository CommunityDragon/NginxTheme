// Mounting the palette: the host element, the visual-viewport tracking and open/close (the page
// lock is ./page-lock.ts). The palette itself is ../components/palette/; this is what the
// extension's command calls.
//
// mountSearch() sets up, in order:
//   1. (first call) closing at once on pagehide, and Esc with focus outside the palette
//   2. (first call) the kept query: the 404 page's missing name, or what was typed before the
//      chunk arrived
//   3. the host (#searchRoot, made when missing) and its render root
//   4. show(): closes open popovers, locks the page, tracks the visual viewport, paints the
//      palette, focuses its field and dispatches cd:search-open
//      (already open: it paints again and puts focus back in the field instead)
import { render } from "preact";
import { Palette } from "../components/palette";
import { lockPage } from "./page-lock";
import { session } from "./session";
import type { SearchOpts } from "./types";

/** the palette's host and where it stands */
interface Mounted {
  /** the host element */
  el: HTMLElement;
  /** the options it was last opened with */
  o: SearchOpts;
  /** the palette is up */
  open: boolean;
  /** closing: the palette plays its exit before it goes */
  out: boolean;
  /** where focus goes back on close (for a keyboard user) */
  ret: Element | null;
  /** opened from the keyboard */
  kb: boolean;
}
let mounted: Mounted | null = null;
let exitTimer = 0;

// sized to what is visible: the on-screen keyboard never covers the results or the count
let tracking = false;
const fitViewport = () => {
  const viewport = window.visualViewport;
  if (!viewport || !mounted) return;
  const style = mounted.el.style;
  style.setProperty("--vvt", `${viewport.offsetTop}px`);
  style.setProperty("--vvh", `${viewport.height}px`);
  mounted.el.classList.toggle(
    "is-keyboard-open",
    document.documentElement.clientHeight - viewport.height > 120,
  );
};
function track(enabled: boolean) {
  const viewport = window.visualViewport;
  if (!viewport || enabled === tracking) return;
  tracking = enabled;
  for (const eventName of ["resize", "scroll"])
    if (enabled) viewport.addEventListener(eventName, fitViewport);
    else viewport.removeEventListener(eventName, fitViewport);
  if (enabled) fitViewport();
}

function paint() {
  if (!mounted) return;
  render(
    mounted.open || mounted.out ? (
      <Palette options={mounted.o} closing={mounted.out} onClose={() => close()} />
    ) : null,
    mounted.el,
  );
}

function focusInput() {
  const input = mounted?.el.querySelector<HTMLInputElement>(".search-bar input");
  if (!input) return;
  input.focus({ preventScroll: true });
  // with a mouse, typing replaces the kept query; on touch, or while it is still being typed, the
  // caret goes to its end
  if (!session.typing && matchMedia("(hover:hover)").matches) input.select();
  else input.setSelectionRange(input.value.length, input.value.length);
  session.typing = false;
}

function show() {
  if (!mounted) return;
  clearTimeout(exitTimer);
  // a popover left open would sit above the palette
  try {
    for (const popover of document.querySelectorAll<HTMLElement>(":popover-open"))
      popover.hidePopover();
  } catch {}
  mounted.open = true;
  mounted.out = false;
  lockPage(true);
  track(true);
  paint();
  // in the same task as the tap or key: iOS keeps the keyboard up (core hands focus over from its
  // stand-in field when the chunk was still loading)
  focusInput();
  // the palette is up: the phone menu sheet (navmenu) closes behind it
  document.dispatchEvent(new Event("cd:search-open"));
}

const shown = (element: Element | null): element is HTMLElement =>
  element instanceof HTMLElement && element.isConnected && element.getClientRects().length > 0;

function close(now = false) {
  if (!mounted?.open) return;
  const current = mounted;
  current.open = false;
  // a keyboard user gets focus back where it was (or on the menu button, when that was the phone
  // menu's row); after a tap or a click nothing keeps focus: no ring, no keyboard
  const focusBack = current.kb
    ? [current.ret, document.getElementById("projBtn")].find(shown)
    : undefined;
  const active = document.activeElement;
  if (focusBack && focusBack !== document.body) focusBack.focus({ preventScroll: true });
  else if (active instanceof HTMLElement && current.el.contains(active)) active.blur();
  const finish = () => {
    clearTimeout(exitTimer);
    if (mounted !== current || current.open) return;
    current.out = false;
    paint();
    lockPage(false);
    track(false);
  };
  if (now || matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
  else {
    current.out = true;
    paint();
    // phones fade through the opaque scrim: the sheet goes first, then the scrim (CSS)
    exitTimer = window.setTimeout(
      finish,
      matchMedia("(max-width:640px),(max-height:480px)").matches ? 210 : 140,
    );
  }
}

/** Mount (or re-open) the search palette. Idempotent: later calls update opts and open it, or
 *  (when it is open) put focus back in its field.
 *  `host`: null means #searchRoot (made when missing).
 *  `given`: core hands over its route as is (plus `from` and `kb`), so `home`, the channel searched
 *  outside a patch, stands in for an empty `patch`. `t`, `lang` and `q` (the 404 page's missing
 *  name) left out come from window.CD, which core does not pass. */
export function mountSearch(
  host: HTMLElement | null,
  given: Partial<SearchOpts> & { home?: string },
): void {
  const CD = window.CD;
  if (!host) {
    host = document.getElementById("searchRoot");
    if (!host) {
      host = document.createElement("div");
      host.id = "searchRoot";
      document.body.append(host);
    }
  }
  const opts: SearchOpts = {
    t: (key) => CD?.dictionary?.[key] || "",
    lang: CD?.lang,
    q: CD?.status === 404 ? CD.segments[CD.segments.length - 1] : undefined,
    ...given,
    patch: given.patch || given.home || "",
    prefix: given.prefix || "",
  };
  if (!mounted) {
    // leaving the page: gone at once, so a page restored from the back/forward cache is unlocked
    addEventListener("pagehide", () => close(true));
    // Esc with focus outside the palette (a screen reader can move it there)
    document.addEventListener("keydown", (e) => {
      if (mounted?.open && e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        close();
      }
    });
    if (opts.q) session.q = opts.q;
    // anything typed before the chunk arrived: core's stand-in field, or the page's own box
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.value && !host.contains(active)) {
      session.q = active.value;
      session.typing = true;
    }
  }
  if (!mounted || mounted.el !== host) {
    if (mounted) render(null, mounted.el);
    mounted = { el: host, o: opts, open: false, out: false, ret: null, kb: false };
  }
  mounted.o = opts;
  if (mounted.open) {
    paint();
    focusInput();
    return;
  }
  mounted.ret = opts.from ?? document.activeElement;
  mounted.kb = !!opts.kb;
  show();
}
