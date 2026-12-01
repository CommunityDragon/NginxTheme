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

/** how long the sheet's fade-out runs before it is hidden */
const SHEET_FADE_MS = 250;

/** the menu button's sheet on phones, built on the first open */
export function phoneMenu(deps: MenuDeps): PhoneMenu {
  const { nav, menuButton, phone, fullScreenSearch, entry, hidePanel } = deps;
  drawFoldingIcon(menuButton);
  updateRole(menuButton, phone);
  let menuSheet: PhoneSheet | undefined;
  let hideTimer = 0;
  const buildSheet = () => phoneSheet({ nav, menuButton, fullScreenSearch, toggle, entry });

  // quick: no fade, for a hand-off to what opens on top (search, settings)
  const toggle: Toggle = (open = !isMenuOpen(), byKeyboard, quick) => {
    if (!menuButton || open === isMenuOpen()) {
      return;
    }

    if (open) {
      menuSheet ||= buildSheet();
    }
    if (!menuSheet) {
      return;
    }

    clearTimeout(hideTimer);
    // first: hidePanel() resets the expanded state of a desktop trigger, the menu button included
    if (open) {
      hidePanel();
    }

    labelMenuButton(menuButton, open);
    if (open) {
      openSheet(menuSheet, byKeyboard, deps);
    } else {
      hideTimer = closeSheet(menuSheet.sheet, { byKeyboard, quick }, deps);
    }
    dispatchEvent(new Event("scroll")); // core's nav state: solid and blurred while open
  };

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isMenuOpen()) {
      toggle(false, true);
    }
  });
  phone.addEventListener("change", () => {
    updateRole(menuButton, phone);
    if (!phone.matches) {
      toggle(false);
    }
  });
  return {
    toggle,
    prebuild: () =>
      (window.requestIdleCallback ?? setTimeout)(() => {
        menuSheet ||= buildSheet();
      }),
  };
}

// three bars that fold into an X (the sprite's single path cannot); drawn on the sprite's 24 grid
function drawFoldingIcon(menuButton: HTMLElement | null) {
  const menuIcon = menuButton?.querySelector(".site-nav__burger-icon");
  if (menuIcon) {
    menuIcon.innerHTML = '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>';
    menuIcon.setAttribute("viewBox", "0 0 24 24");
  }
}

// on a phone the button is the menu, not Projects
function updateRole(menuButton: HTMLElement | null, phone: MediaQueryList) {
  if (!menuButton) {
    return;
  }
  if (phone.matches) {
    menuButton.setAttribute("aria-label", word("navbar.menu", "Menu"));
    menuButton.setAttribute("aria-controls", "mm");
  } else {
    menuButton.removeAttribute("aria-label");
    menuButton.setAttribute("aria-controls", "ppop");
  }
}

function isMenuOpen() {
  return document.documentElement.classList.contains("is-phone-menu-open");
}

function labelMenuButton(menuButton: HTMLElement, open: boolean) {
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute(
    "aria-label",
    open ? word("navbar.closeMenu", "Close menu") : word("navbar.menu", "Menu"),
  );
}

/** shows the sheet, refreshed, at its top; by keyboard, focus goes to its first item */
function openSheet(
  menuSheet: PhoneSheet,
  byKeyboard: boolean | undefined,
  { ctx, entry }: MenuDeps,
) {
  const sheet = menuSheet.sheet;
  menuSheet.refresh();
  (document.activeElement as HTMLElement | null)?.blur?.();
  sheet.hidden = false;
  sheet.scrollTop = 0;
  void sheet.offsetWidth;
  document.documentElement.classList.add("is-phone-menu-open");
  entry.hold();
  if (byKeyboard) {
    sheet.querySelector<HTMLElement>("a[href],button")?.focus();
  }
  // Settings and search are a tap away: the extensions listening for this get ready
  ctx.hooks.emit(NAV_OPEN_HOOK);
}

/** fades the sheet out (or hides it at once, quick); by keyboard, focus goes back to the button.
 *  Returns the fade's timer, 0 for none */
function closeSheet(
  sheet: HTMLElement,
  { byKeyboard, quick }: { byKeyboard?: boolean; quick?: boolean },
  { menuButton, entry }: MenuDeps,
) {
  const html = document.documentElement;
  let hideTimer = 0;
  if (quick) {
    hideQuickly(sheet);
  } else {
    hideTimer = window.setTimeout(() => {
      sheet.hidden = true;
    }, SHEET_FADE_MS);
  }
  html.classList.remove("is-phone-menu-open");
  entry.release();
  if (byKeyboard) {
    menuButton?.focus();
  }
  return hideTimer;
}

/** hidden at once, with the closing transitions off for the two frames it takes */
function hideQuickly(sheet: HTMLElement) {
  const html = document.documentElement;
  html.classList.add("is-phone-menu-closing-quickly");
  sheet.hidden = true;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => html.classList.remove("is-phone-menu-closing-quickly")),
  );
}
