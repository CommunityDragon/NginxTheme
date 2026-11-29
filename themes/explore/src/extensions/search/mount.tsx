// Mounting the palette: the host element, the page lock, the visual-viewport tracking and open/close.
// The palette itself is ./components/Palette.tsx; this is what the extension's command calls.
import { render } from "preact";
import { over } from "../../core/scroll.ts";
import { Palette } from "./components/Palette.tsx";
import { session } from "./state/session.ts";
import type { SearchOpts } from "./types.ts";

interface Mounted {
  el: HTMLElement;
  o: SearchOpts;
  open: boolean;
  /** closing: the palette plays its exit before it goes */
  out: boolean;
  ret: Element | null;
  kb: boolean;
}
let m: Mounted | null = null;
let tOut = 0;

// the page under the palette stays still without a scroll bar jump; on iPhone Safari 26
// (over() > 0) html overflow stays normal so WebKit paints .cds-scrim past 100dvh behind the URL bar
let saved: { o: string; g: string; y: number } | null = null;
function lock(on: boolean) {
  const de = document.documentElement;
  if (on) {
    if (saved) return;
    saved = {
      o: de.style.overflow,
      g: de.style.scrollbarGutter,
      y: scrollY,
    };
    if (innerWidth > de.clientWidth) de.style.scrollbarGutter = "stable";
    if (!over()) de.style.overflow = "hidden";
  } else if (saved) {
    const s = saved;
    saved = null;
    de.style.overflow = s.o;
    de.style.scrollbarGutter = s.g;
    if (Math.abs(scrollY - s.y) > 1) scrollTo(0, s.y);
  }
}

// sized to what is visible: the on-screen keyboard never covers the results or the count
let vvOn = false;
const vvf = () => {
  const v = window.visualViewport;
  if (!v || !m) return;
  const s = m.el.style;
  s.setProperty("--vvt", `${v.offsetTop}px`);
  s.setProperty("--vvh", `${v.height}px`);
  m.el.classList.toggle(
    "kbd",
    document.documentElement.clientHeight - v.height > 120,
  );
};
function track(on: boolean) {
  const v = window.visualViewport;
  if (!v || on === vvOn) return;
  vvOn = on;
  for (const ev of ["resize", "scroll"])
    if (on) v.addEventListener(ev, vvf);
    else v.removeEventListener(ev, vvf);
  if (on) vvf();
}

function paint() {
  if (!m) return;
  render(
    m.open || m.out ? (
      <Palette o={m.o} out={m.out} onClose={() => close()} />
    ) : null,
    m.el,
  );
}

function focusInput() {
  const i = m?.el.querySelector<HTMLInputElement>(".cds-in input");
  if (!i) return;
  i.focus({ preventScroll: true });
  // with a mouse, typing replaces the kept query; on touch, or while it is still being typed, the
  // caret goes to its end
  if (!session.typing && matchMedia("(hover:hover)").matches) i.select();
  else i.setSelectionRange(i.value.length, i.value.length);
  session.typing = false;
}

function show() {
  if (!m) return;
  clearTimeout(tOut);
  // a popover left open would sit above the palette
  try {
    for (const p of document.querySelectorAll<HTMLElement>(":popover-open"))
      p.hidePopover();
  } catch {}
  m.open = true;
  m.out = false;
  lock(true);
  track(true);
  paint();
  // in the same task as the tap or key: iOS keeps the keyboard up (core hands focus over from its
  // stand-in field when the chunk was still loading)
  focusInput();
  // the palette is up: the phone menu sheet (navmenu) closes behind it
  document.dispatchEvent(new Event("cd:search-open"));
}

const shown = (x: Element | null): x is HTMLElement =>
  x instanceof HTMLElement && x.isConnected && x.getClientRects().length > 0;

function close(now = false) {
  if (!m?.open) return;
  const cur = m;
  cur.open = false;
  // a keyboard user gets focus back where it was (or on the menu button, when that was the phone
  // menu's row); after a tap or a click nothing keeps focus: no ring, no keyboard
  const back = cur.kb
    ? [cur.ret, document.getElementById("projBtn")].find(shown)
    : undefined;
  const a = document.activeElement;
  if (back && back !== document.body) back.focus({ preventScroll: true });
  else if (a instanceof HTMLElement && cur.el.contains(a)) a.blur();
  const fin = () => {
    clearTimeout(tOut);
    if (m !== cur || cur.open) return;
    cur.out = false;
    paint();
    lock(false);
    track(false);
  };
  if (now || matchMedia("(prefers-reduced-motion: reduce)").matches) fin();
  else {
    cur.out = true;
    paint();
    // phones fade through the opaque scrim: the sheet goes first, then the scrim (CSS)
    tOut = window.setTimeout(
      fin,
      matchMedia("(max-width:640px),(max-height:480px)").matches ? 210 : 140,
    );
  }
}

/** Mount (or re-open) the search palette. Idempotent: later calls update opts and open it, or
 *  (when it is open) put focus back in its field.
 *  `el`: the host; null means #searchRoot (made when missing).
 *  `o`: core hands over its route as is (plus `from` and `kb`), so `home`, the channel searched
 *  outside a patch, stands in for an empty `patch`. `t`, `lang` and `q` (the 404 page's missing
 *  name) left out come from window.CD, which core does not pass. */
export function mountSearch(
  el: HTMLElement | null,
  o: Partial<SearchOpts> & { home?: string },
): void {
  const CD = window.CD;
  if (!el) {
    el = document.getElementById("searchRoot");
    if (!el) {
      el = document.createElement("div");
      el.id = "searchRoot";
      document.body.append(el);
    }
  }
  const opts: SearchOpts = {
    t: (k) => CD?.L?.[k] || "",
    lang: CD?.lang,
    q: CD?.pt === "nf" ? CD.seg[CD.seg.length - 1] : undefined,
    ...o,
    patch: o.patch || o.home || "",
    prefix: o.prefix || "",
  };
  if (!m) {
    // leaving the page: gone at once, so a page restored from the back/forward cache is unlocked
    addEventListener("pagehide", () => close(true));
    // Esc with focus outside the palette (a screen reader can move it there)
    document.addEventListener("keydown", (e) => {
      if (m?.open && e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        close();
      }
    });
    if (opts.q) session.q = opts.q;
    // anything typed before the chunk arrived: core's stand-in field, or the page's own box
    const a = document.activeElement;
    if (a instanceof HTMLInputElement && a.value && !el.contains(a)) {
      session.q = a.value;
      session.typing = true;
    }
  }
  if (!m || m.el !== el) {
    if (m) render(null, m.el);
    m = { el, o: opts, open: false, out: false, ret: null, kb: false };
  }
  m.o = opts;
  if (m.open) {
    paint();
    focusInput();
    return;
  }
  m.ret = opts.from ?? document.activeElement;
  m.kb = !!opts.kb;
  show();
}
