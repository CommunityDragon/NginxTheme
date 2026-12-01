// Phones (after raw): the menu button opens a full-screen sheet under the nav instead of the
// Projects dropdown. Built on the first open. The bar's phone layout is in main.css
// (mobile:chrome), there from the first paint.

import type { Ctx } from "../../../core/ext/api";
import { NAV_OPEN_HOOK } from "../../../lib/events";
import { type PhoneSheet, phoneSheet, type Toggle } from "./phone-sheet";
import type { SheetHistory } from "./sheet-history";
import { word } from "./words";

/** the phone's menu */
export interface PhoneMenu {
  toggle: Toggle;
  /** build the (hidden) sheet ahead, so the first tap only has to show it */
  prebuild(): void;
}

/** what the phone's menu works on */
export interface MenuDeps {
  ctx: Ctx;
  nav: HTMLElement;
  /** the menu button (Projects on wide screens) */
  menuButton: HTMLElement | null;
  phone: MediaQueryList;
  fullScreenSearch: MediaQueryList;
  /** the sheet's history entry */
  entry: SheetHistory;
  /** closes the desktop panel */
  hidePanel: () => void;
}

/** the menu button's sheet on phones, built on the first open */
export function phoneMenu({
  ctx,
  nav,
  menuButton,
  phone,
  fullScreenSearch,
  entry,
  hidePanel,
}: MenuDeps): PhoneMenu {
  const doc = document;
  const html = doc.documentElement;
  const menuIcon = menuButton?.querySelector(".site-nav__burger-icon");
  // three bars that fold into an X (the sprite's single path cannot); drawn on the sprite's 24 grid
  if (menuIcon) {
    menuIcon.innerHTML = '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>';
    menuIcon.setAttribute("viewBox", "0 0 24 24");
  }
  // on a phone the button is the menu, not Projects
  const updateRole = () => {
    if (!menuButton) return;
    if (phone.matches) {
      menuButton.setAttribute("aria-label", word("navbar.menu", "Menu"));
      menuButton.setAttribute("aria-controls", "mm");
    } else {
      menuButton.removeAttribute("aria-label");
      menuButton.setAttribute("aria-controls", "ppop");
    }
  };
  updateRole();
  let menuSheet: PhoneSheet | undefined;
  let hideTimer = 0;
  const buildSheet = () => phoneSheet({ nav, menuButton, fullScreenSearch, toggle, entry });

  // quick: no fade, for a hand-off to what opens on top (search, settings)
  const toggle: Toggle = (
    open = !html.classList.contains("is-phone-menu-open"),
    byKeyboard,
    quick,
  ) => {
    if (!menuButton || open === html.classList.contains("is-phone-menu-open")) return;
    if (open) menuSheet ||= buildSheet();
    if (!menuSheet) return;
    clearTimeout(hideTimer);
    // first: hidePanel() resets the expanded state of a desktop trigger, the menu button included
    if (open) hidePanel();
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute(
      "aria-label",
      open ? word("navbar.closeMenu", "Close menu") : word("navbar.menu", "Menu"),
    );
    const sheet = menuSheet.sheet;
    if (open) {
      menuSheet.refresh();
      (doc.activeElement as HTMLElement | null)?.blur?.();
      sheet.hidden = false;
      sheet.scrollTop = 0;
      void sheet.offsetWidth;
      html.classList.add("is-phone-menu-open");
      entry.hold();
      if (byKeyboard) sheet.querySelector<HTMLElement>("a[href],button")?.focus();
      // Settings and search are a tap away: the extensions listening for this get ready
      ctx.hooks.emit(NAV_OPEN_HOOK);
    } else {
      if (quick) {
        html.classList.add("is-phone-menu-closing-quickly");
        sheet.hidden = true;
        requestAnimationFrame(() =>
          requestAnimationFrame(() => html.classList.remove("is-phone-menu-closing-quickly")),
        );
      } else
        hideTimer = window.setTimeout(() => {
          sheet.hidden = true;
        }, 250);
      html.classList.remove("is-phone-menu-open");
      entry.release();
      if (byKeyboard) menuButton.focus();
    }
    dispatchEvent(new Event("scroll")); // core's nav state: solid and blurred while open
  };
  doc.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && html.classList.contains("is-phone-menu-open")) toggle(false, true);
  });
  phone.addEventListener("change", () => {
    updateRole();
    if (!phone.matches) toggle(false);
  });
  return {
    toggle,
    prebuild: () =>
      (window.requestIdleCallback ?? setTimeout)(() => {
        menuSheet ||= buildSheet();
      }),
  };
}
