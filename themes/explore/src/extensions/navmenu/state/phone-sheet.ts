// The phone sheet's behaviour: search and settings hand off to what opens over it, the theme
// buttons, links that leave, and Tab kept inside.
import type { PageExt } from "../../../api";
import { onEvent, SEARCH_OPEN_EVENT } from "../../../lib/events";
import { escapeHtml } from "../../../lib/html";
import type { SheetHistory } from "./sheet-history";
import { type SheetMarkup, sheetMarkup } from "./sheet-markup";
import { drawPins } from "./sheet-pins";
import { word } from "./words";

/** opens (true) or closes the sheet; byKeyboard: focus moves; quick: no fade */
export type Toggle = (open?: boolean, byKeyboard?: boolean, quick?: boolean) => void;

/** the phone's sheet */
export interface PhoneSheet {
  /** #mm */
  sheet: HTMLElement;
  /** what may have changed since the last open: the scope (search label), pins, the theme, and the
   *  page itself (the JSON link) */
  refresh(): void;
}

/** what the phone's sheet works on */
export interface SheetDeps {
  /** the page's places: the sheet goes after the nav (nav.after) */
  page: PageExt["page"];
  /** aborted when the extension turns off */
  signal: AbortSignal;
  /** the menu button */
  menuButton: HTMLElement | null;
  /** search's full-screen palette */
  fullScreenSearch: MediaQueryList;
  toggle: Toggle;
  /** the sheet's history entry */
  entry: SheetHistory;
}

/** the most the sheet waits for search to open over it before it goes anyway */
const SEARCH_WAIT_MS = 1500;
/** under a full-screen palette: until its backdrop is opaque */
const BACKDROP_MS = 120;
/** the most the menu waits for a sheet before it goes anyway */
const SHEET_WAIT_MS = 3000;

/** builds the sheet and wires its buttons, links and Tab */
export function phoneSheet(deps: SheetDeps): PhoneSheet {
  const markup = sheetMarkup(deps.page.mount);
  const { sheet, search: searchButton } = markup;
  searchButton.addEventListener("click", () => handOffToSearch(deps));

  const markTheme = themeMarker(sheet);
  // the theme can change elsewhere too (the settings sheet, the system, another tab)
  const themeObserver = new MutationObserver(markTheme);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  deps.signal.addEventListener("abort", () => themeObserver.disconnect(), { once: true });

  const refresh = () => {
    refreshSheet(markup);
    markTheme();
  };
  (sheet.querySelector(".phone-menu__settings") as HTMLElement).onclick = () => {
    openSheet("setBtn", deps);
  };
  (sheet.querySelector(".phone-menu__tools") as HTMLElement).onclick = (e) => {
    const isPlain = !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
    // off, or in another tab: it is the link that it says
    if (isPlain && !window.CD.disabledExtensions.library) {
      e.preventDefault();
      e.stopPropagation();
      openSheet("toolsBtn", deps);
    }
  };
  (sheet.querySelector(".phone-menu__theme") as HTMLElement).onclick = (e) => {
    pickTheme(e.target as Element);
    markTheme();
  };

  sheet.addEventListener("click", (e) => followLink(e, deps));
  sheet.addEventListener("keydown", (e) => keepTabInside(e, sheet, deps.menuButton));
  return { sheet, refresh };
}

// The sheet stays until the palette is up over it (search says so), then goes: at once under a
// full-screen palette once its backdrop is opaque, with its own fade under a card. Never stuck: it
// goes after 1.5 s whatever happened.
function handOffToSearch({ fullScreenSearch, toggle, entry, signal }: SheetDeps) {
  const handOff = () => {
    stopListening();
    clearTimeout(fallbackTimer);
    signal.removeEventListener("abort", stopWaiting);
    entry.adopt();
    if (fullScreenSearch.matches) {
      setTimeout(() => toggle(false, false, true), backdropDelay());
    } else {
      toggle(false);
    }
  };
  const stopListening = onEvent(SEARCH_OPEN_EVENT, handOff);
  const fallbackTimer = setTimeout(handOff, SEARCH_WAIT_MS);
  // turned off meanwhile: nothing to hand off
  const stopWaiting = () => {
    stopListening();
    clearTimeout(fallbackTimer);
  };
  signal.addEventListener("abort", stopWaiting, { once: true });
}

function backdropDelay() {
  return matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : BACKDROP_MS;
}

/** returns markTheme: the theme button of the page's theme marked pressed */
function themeMarker(sheet: HTMLElement) {
  const html = document.documentElement;
  const themeButtons = sheet.querySelectorAll<HTMLElement>(".phone-menu__theme button");
  return () => {
    for (const button of themeButtons) {
      const isPageTheme = (button.dataset.t === "d") === html.classList.contains("dark");
      button.setAttribute("aria-pressed", String(isPageTheme));
    }
  };
}

/** what may have changed since the last open (but the theme): the scope (search label), pins, and
 *  the page itself (the JSON link) */
function refreshSheet({ sheet, search: searchButton, pins: pinsSection }: SheetMarkup) {
  const doc = document;
  const scopeLabel = doc.getElementById("miniQ")?.innerHTML;
  (searchButton.lastElementChild as HTMLElement).innerHTML =
    scopeLabel || escapeHtml(word("search.label", "Search"));
  const jsonLink = doc.getElementById("jsonA") as HTMLAnchorElement | null;
  const sheetJsonLink = sheet.querySelector<HTMLAnchorElement>(".phone-menu__json");
  if (jsonLink && sheetJsonLink) {
    sheetJsonLink.href = jsonLink.href;
  }
  drawPins(pinsSection);
}

// The gear and the Tools button leave the nav on phones; these open the same sheets (loading them the
// first time). The menu stays until the sheet is there, then goes at once under it, and its entry of
// the history is the sheet's (lib/sheet-switch).
function openSheet(buttonId: string, { menuButton, toggle }: SheetDeps) {
  // the sheet gives focus back on close to what had it when it opened: the menu button, not
  // this row (hidden by then, so focus would fall to <body>)
  menuButton?.focus({ preventScroll: true });
  document.getElementById(buttonId)?.click();
  closeUnderSheet(toggle);
}

/** closes the menu as soon as a sheet is open: a Back after that is the sheet's */
function closeUnderSheet(toggle: Toggle) {
  const close = () => {
    observer.disconnect();
    clearTimeout(fallbackTimer);
    toggle(false, false, true);
  };
  const observer = new MutationObserver(() => {
    if (document.querySelector("dialog.tearsheet[open]")) {
      close();
    }
  });
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributeFilter: ["open"],
  });
  const fallbackTimer = setTimeout(close, SHEET_WAIT_MS);
}

/** a press on the other theme's button: core's own button switches it (and stores the choice) */
function pickTheme(target: Element) {
  const button = target.closest<HTMLElement>("button");
  const isDark = document.documentElement.classList.contains("dark");
  if (button && (button.dataset.t === "d") !== isDark) {
    document.getElementById("themeBtn")?.click();
  }
}

/** a link in the sheet closes it */
function followLink(e: MouseEvent, { entry, toggle }: SheetDeps) {
  const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
  if (!link) {
    return;
  }
  // a plain click that leaves in this tab takes the menu's history entry with it (replace), so
  // Back from the next page comes straight back here, menu closed
  if (entry.held && isPlainClickHere(e, link)) {
    e.preventDefault();
    entry.forget();
    toggle(false);
    location.replace(link.href);
  } else {
    toggle(false);
  }
}

/** a left click, no modifier, on a link that opens in this tab */
function isPlainClickHere(e: MouseEvent, link: HTMLAnchorElement) {
  const hasModifier = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
  return (
    !e.defaultPrevented &&
    e.button === 0 &&
    !hasModifier &&
    !link.target &&
    !link.hasAttribute("download")
  );
}

/** Tab stays inside: past the last item back to the menu button, Shift+Tab the other way */
function keepTabInside(e: KeyboardEvent, sheet: HTMLElement, menuButton: HTMLElement | null) {
  if (e.key !== "Tab" || !menuButton) {
    return;
  }
  const focusable = [menuButton, ...sheet.querySelectorAll<HTMLElement>("a[href],button")];
  const position = focusable.indexOf(document.activeElement as HTMLElement);
  const last = focusable.length - 1;
  const isAtEnd = e.shiftKey ? position <= 0 : position === last;
  if (isAtEnd) {
    e.preventDefault();
    focusable[e.shiftKey ? last : 0].focus();
  }
}
