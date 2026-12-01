// The phone sheet's behaviour: search and settings hand off to what opens over it, the theme
// buttons, links that leave, and Tab kept inside.
import { onEvent, SEARCH_OPEN_EVENT } from "../../../lib/events";
import { escapeHtml } from "../../../lib/html";
import type { SheetHistory } from "./sheet-history";
import { sheetMarkup } from "./sheet-markup";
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
  nav: HTMLElement;
  /** the menu button */
  menuButton: HTMLElement | null;
  /** search's full-screen palette */
  fullScreenSearch: MediaQueryList;
  toggle: Toggle;
  /** the sheet's history entry */
  entry: SheetHistory;
}

/** builds the sheet and wires its buttons, links and Tab */
export function phoneSheet({
  nav,
  menuButton,
  fullScreenSearch,
  toggle,
  entry,
}: SheetDeps): PhoneSheet {
  const doc = document;
  const html = doc.documentElement;
  const { sheet, search: searchButton, pins: pinsSection } = sheetMarkup(nav);
  // The sheet stays until the palette is up over it (search says so), then goes: at once under a
  // full-screen palette once its backdrop is opaque, with its own fade under a card. Never stuck:
  // it goes after 1.5 s whatever happened.
  searchButton.addEventListener("click", () => {
    const handOff = () => {
      stopListening();
      clearTimeout(fallbackTimer);
      entry.adopt();
      if (!fullScreenSearch.matches) toggle(false);
      else
        setTimeout(
          () => toggle(false, false, true),
          matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 120,
        );
    };
    const stopListening = onEvent(SEARCH_OPEN_EVENT, handOff);
    const fallbackTimer = setTimeout(handOff, 1500);
  });
  const themeButtons = sheet.querySelectorAll<HTMLElement>(".phone-menu__theme button");
  const markTheme = () => {
    for (const button of themeButtons)
      button.setAttribute(
        "aria-pressed",
        String((button.dataset.t === "d") === html.classList.contains("dark")),
      );
  };
  // the theme can change elsewhere too (the settings sheet, the system, another tab)
  new MutationObserver(markTheme).observe(html, {
    attributes: true,
    attributeFilter: ["class"],
  });
  const refresh = () => {
    const scopeLabel = doc.getElementById("miniQ")?.innerHTML;
    (searchButton.lastElementChild as HTMLElement).innerHTML =
      scopeLabel || escapeHtml(word("search.label", "Search"));
    const jsonLink = doc.getElementById("jsonA") as HTMLAnchorElement | null;
    const sheetJsonLink = sheet.querySelector<HTMLAnchorElement>(".phone-menu__json");
    if (jsonLink && sheetJsonLink) sheetJsonLink.href = jsonLink.href;
    drawPins(pinsSection);
    markTheme();
  };
  // the gear leaves the nav on phones; this opens the same settings sheet (loading it the first
  // time). The menu stays until the sheet is up, then goes at once under it: no gap, no flash.
  (sheet.querySelector(".phone-menu__settings") as HTMLElement).onclick = () => {
    // the dialog gives focus back on close to what had it when it opened: the menu button, not
    // this row (hidden by then, so focus would fall to <body>)
    menuButton?.focus({ preventScroll: true });
    doc.getElementById("setBtn")?.click();
    let frames = 0;
    const settings = () => doc.getElementById("sheet") as HTMLDialogElement | null;
    const waitForSettings = () =>
      settings()?.open || ++frames > 180
        ? toggle(false, false, true)
        : requestAnimationFrame(waitForSettings);
    waitForSettings();
  };
  (sheet.querySelector(".phone-menu__theme") as HTMLElement).onclick = (e) => {
    const button = (e.target as Element).closest<HTMLElement>("button");
    if (button && (button.dataset.t === "d") !== html.classList.contains("dark"))
      doc.getElementById("themeBtn")?.click(); // core: switches and stores the choice
    markTheme();
  };
  sheet.addEventListener("click", (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!link) return;
    // a plain click that leaves in this tab takes the menu's history entry with it (replace), so
    // Back from the next page comes straight back here, menu closed
    if (
      entry.held &&
      !e.defaultPrevented &&
      e.button === 0 &&
      !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) &&
      !link.target &&
      !link.hasAttribute("download")
    ) {
      e.preventDefault();
      entry.forget();
      toggle(false);
      location.replace(link.href);
    } else toggle(false);
  });
  sheet.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || !menuButton) return;
    const focusable = [menuButton, ...sheet.querySelectorAll<HTMLElement>("a[href],button")];
    const position = focusable.indexOf(doc.activeElement as HTMLElement);
    if (e.shiftKey ? position <= 0 : position === focusable.length - 1) {
      e.preventDefault();
      focusable[e.shiftKey ? focusable.length - 1 : 0].focus();
    }
  });
  return { sheet, refresh };
}
