// Phones (after raw): the menu button opens a full-screen sheet under the nav instead of the
// Projects dropdown. Built on the first open. The bar's phone layout is in main.css
// (mobile:chrome), there from the first paint.
import type { Ctx } from "../../../core/ext/api";
import { type PhoneSheet, phoneSheet, type Toggle } from "./phone-sheet";
import type { SheetHistory } from "./sheet-history";
import { word } from "./words";

export interface PhoneMenu {
  toggle: Toggle;
  /** build the (hidden) sheet ahead, so the first tap only has to show it */
  prebuild(): void;
}

export interface MenuDeps {
  ctx: Ctx;
  nav: HTMLElement;
  /** the menu button (Projects on wide screens) */
  pj: HTMLElement | null;
  phone: MediaQueryList;
  full: MediaQueryList;
  /** the sheet's history entry */
  entry: SheetHistory;
  /** closes the desktop panel */
  hidePanel: () => void;
}

export function phoneMenu({ ctx, nav, pj, phone, full, entry, hidePanel }: MenuDeps): PhoneMenu {
  const d = document;
  const h = d.documentElement;
  const mb = pj?.querySelector(".mb");
  // three bars that fold into an X (the sprite's single path cannot); drawn on the sprite's 24 grid
  if (mb) {
    mb.innerHTML = '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>';
    mb.setAttribute("viewBox", "0 0 24 24");
  }
  // on a phone the button is the menu, not Projects
  const role = () => {
    if (!pj) return;
    if (phone.matches) {
      pj.setAttribute("aria-label", word("navbar.menu", "Menu"));
      pj.setAttribute("aria-controls", "mm");
    } else {
      pj.removeAttribute("aria-label");
      pj.setAttribute("aria-controls", "ppop");
    }
  };
  role();
  let mm: PhoneSheet | undefined;
  let tMm = 0;
  const build = () => phoneSheet({ nav, pj, full, toggle, entry });

  // quick: no fade, for a hand-off to what opens on top (search, settings)
  const toggle: Toggle = (on = !h.classList.contains("mo"), kb, quick) => {
    if (!pj || on === h.classList.contains("mo")) return;
    if (on) mm ||= build();
    if (!mm) return;
    clearTimeout(tMm);
    // first: hidePanel() resets the expanded state of a desktop trigger, the menu button included
    if (on) hidePanel();
    pj.setAttribute("aria-expanded", String(on));
    pj.setAttribute(
      "aria-label",
      on ? word("navbar.closeMenu", "Close menu") : word("navbar.menu", "Menu"),
    );
    const m = mm.sheet;
    if (on) {
      mm.refresh();
      (d.activeElement as HTMLElement | null)?.blur?.();
      m.hidden = false;
      m.scrollTop = 0;
      void m.offsetWidth;
      h.classList.add("mo");
      entry.hold();
      if (kb) m.querySelector<HTMLElement>("a[href],button")?.focus();
      // Settings and search are a tap away: the extensions listening for this get ready
      ctx.hooks.emit("nav:open");
    } else {
      if (quick) {
        h.classList.add("mmq");
        m.hidden = true;
        requestAnimationFrame(() => requestAnimationFrame(() => h.classList.remove("mmq")));
      } else
        tMm = window.setTimeout(() => {
          m.hidden = true;
        }, 250);
      h.classList.remove("mo");
      entry.release();
      if (kb) pj.focus();
    }
    dispatchEvent(new Event("scroll")); // core's nav state: solid and blurred while open
  };
  d.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && h.classList.contains("mo")) toggle(false, true);
  });
  phone.addEventListener("change", () => {
    role();
    if (!phone.matches) toggle(false);
  });
  return {
    toggle,
    prebuild: () =>
      (window.requestIdleCallback ?? setTimeout)(() => {
        mm ||= build();
      }),
  };
}
