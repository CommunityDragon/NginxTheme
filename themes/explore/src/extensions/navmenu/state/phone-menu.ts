// Phones (after raw): the menu button opens a full-screen sheet under the nav instead of the
// Projects dropdown. Built on the first open. The bar's phone layout is in main.css
// (mobile:chrome), there from the first paint.

import type { PageExt } from "../../../api";
import { NAV_OPEN_HOOK } from "../../../lib/events";
import { lockPage } from "../../../lib/page-lock";
import { type PhoneSheet, phoneSheet, type Toggle } from "./phone-sheet";
import { onAbort, restoreAttributes } from "./restore";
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
  ext: Pick<PageExt, "page" | "emit" | "signal">;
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
  const { ext, menuButton, phone, fullScreenSearch, entry, hidePanel } = deps;
  const { signal } = ext;
  const html = document.documentElement;
  restoreAttributes(signal, menuButton, ["aria-label", "aria-controls", "aria-expanded"]);
  drawFoldingIcon(menuButton, signal);
  updateRole(menuButton, phone);
  let menuSheet: PhoneSheet | undefined;
  let hideTimer = 0;
  const buildSheet = () =>
    phoneSheet({ page: ext.page, signal, menuButton, fullScreenSearch, toggle, entry });

  // quick: no fade, for a hand-off to what opens on top (search, settings)
  const toggle: Toggle = (open = !isMenuOpen(), byKeyboard, quick) => {
    if (signal.aborted || !menuButton || open === isMenuOpen()) {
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

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && isMenuOpen()) {
        toggle(false, true);
      }
    },
    { signal },
  );
  phone.addEventListener(
    "change",
    () => {
      updateRole(menuButton, phone);
      if (!phone.matches) {
        toggle(false);
      }
    },
    { signal },
  );
  // turned off: the page has no menu state left (the sheet itself is a box, which goes by itself)
  onAbort(signal, () => {
    const wasOpen = isMenuOpen();
    clearTimeout(hideTimer);
    html.classList.remove("is-phone-menu-open", "is-phone-menu-closing-quickly");
    if (menuSheet) {
      lockPage(menuSheet.sheet, false);
    }
    if (wasOpen) {
      // core's nav state: solid and blurred while the menu is open
      dispatchEvent(new Event("scroll"));
    }
  });
  return {
    toggle,
    prebuild: () =>
      (window.requestIdleCallback ?? setTimeout)(() => {
        if (!signal.aborted) {
          menuSheet ||= buildSheet();
        }
      }),
  };
}

// three bars that fold into an X (the sprite's single path cannot); drawn on the sprite's 24 grid
function drawFoldingIcon(menuButton: HTMLElement | null, signal: AbortSignal) {
  const menuIcon = menuButton?.querySelector(".site-nav__burger-icon");
  if (menuIcon) {
    const markup = menuIcon.innerHTML;
    onAbort(signal, () => {
      menuIcon.innerHTML = markup;
    });
    restoreAttributes(signal, menuIcon, ["viewBox"]);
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
    menuButton.setAttribute("aria-controls", "mm");
  } else {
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
  { ext, entry }: MenuDeps,
) {
  const sheet = menuSheet.sheet;
  menuSheet.refresh();
  (document.activeElement as HTMLElement | null)?.blur?.();
  sheet.hidden = false;
  sheet.scrollTop = 0;
  void sheet.offsetWidth;
  lockPage(sheet, true);
  document.documentElement.classList.add("is-phone-menu-open");
  entry.hold();
  if (byKeyboard) {
    sheet.querySelector<HTMLElement>("a[href],button")?.focus();
  }
  // Settings and search are a tap away: the extensions listening for this get ready
  ext.emit(NAV_OPEN_HOOK);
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
  lockPage(sheet, false);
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
