// The phone menu. On a phone the projects button (#nav-projects-button) is a menu button that opens
// a full-screen sheet (#phone-menu) under the nav in place of the desktop dropdowns. The sheet
// holds a search row, the games, projects and community links, actions for this page and the theme
// switch, with "Support us" at the bottom. It is built on the first open, from clones of the
// desktop menus' links.
//
// The classes on <html>: "is-phone-menu-open" while the sheet is open (parts/nav-phone-menu.css
// fades it in), and "is-phone-menu-instant-close" for the two frames of an instant close, which
// turns that fade off.
//
// initPhoneMenu() wires up the menu button. toggleMenuSheet(), which menus.ts calls too, builds the
// sheet on the first open (buildSheet()), then shows or hides it.
// Each step is a function below its caller, in the order it is called.

import { $ } from "../../shared/dom.ts";
import { navBar, rootElement } from "../../shared/page.ts";
import { escapeHtml } from "../../shared/text.ts";
import { phoneLayout } from "./phone-breakpoint.ts";
import { updateNavLooks } from "./scroll-look.ts";
import { setTheme } from "./theme-toggle.ts";

/** Closes the nav's dropdowns as the sheet opens; menus.ts provides it with setCloseDropdowns(). */
let closeDropdowns = () => {};

/** Lets menus.ts hand over the function that closes its dropdowns. */
export const setCloseDropdowns = (close: () => void) => {
  closeDropdowns = close;
};

// The menu button, which initPhoneMenu() finds, and the sheet, which its first open builds.
let menuButton: HTMLElement;
let sheet: HTMLElement;

// The parts of the sheet that refreshSheet() brings up to date on each open.
let searchRow: HTMLElement;
let themeButtons: NodeListOf<HTMLButtonElement>;

/** Hides the sheet once its fade-out ends. */
let hideTimer = 0;

/** Sets up the menu button's sheet; the sheet itself is built on the first open. */
export function initPhoneMenu() {
  menuButton = $("#nav-projects-button");

  updateButtonName();
  addEventListener("keydown", closeOnEscape);
  // Leaving the phone layout closes the sheet.
  phoneLayout.addEventListener("change", onLayoutChange);
}

/**
 * Opens the sheet (`open` true), closes it (false), or with no `open` switches it. `fromKeyboard`:
 * the keyboard asked, so the focus moves into the sheet, or back to the button on closing.
 * `instant`: closes it at once, with no fade. Does nothing before initPhoneMenu() has run.
 */
export function toggleMenuSheet(
  open = !rootElement.classList.contains("is-phone-menu-open"),
  fromKeyboard?: boolean,
  instant?: boolean,
) {
  const isMenuReady = menuButton !== undefined;
  if (!isMenuReady || open === rootElement.classList.contains("is-phone-menu-open")) {
    return;
  }
  if (open && !sheet) {
    buildSheet();
  }

  clearTimeout(hideTimer);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Close menu" : "Menu");
  if (open) {
    showSheet(fromKeyboard);
  } else {
    hideSheet(fromKeyboard, instant);
  }
  updateNavLooks();
}

/** Builds the sheet and its handlers, and puts it in the page right after the nav. */
function buildSheet() {
  sheet = document.createElement("div");
  sheet.id = "phone-menu";
  sheet.hidden = true;
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", "Menu");

  // The links menu ends with the Support us link, which goes to the footer instead.
  const communityLinks = cloneChildren("#nav-links-menu");
  const supportLink = communityLinks.pop() as HTMLAnchorElement;
  const pageActions = makePageActions();
  const footer = makeFooter(supportLink);
  searchRow = makeSearchRow();

  const sheetInner = document.createElement("div");
  sheetInner.className = "phone-menu__inner";
  sheetInner.append(
    searchRow,
    makeSection("Games", "phone-menu__games", cloneChildren("#nav-games-menu")),
    makeSection("Projects", "phone-menu__projects", cloneChildren("#nav-projects-menu")),
    makeSection("Community", "phone-menu__links", communityLinks),
    ...(pageActions.children.length
      ? [makeSection("This page", "phone-menu__page", [...pageActions.children])]
      : []),
    footer,
  );
  sheet.append(sheetInner);
  const sheetAnchor = navBar.closest("#nav-edge-sticky") || navBar;
  sheetAnchor.after(sheet);
  // The clones would duplicate the desktop menus' ids.
  for (const element of sheet.querySelectorAll("[id]")) {
    element.removeAttribute("id");
  }

  wireSheet();
}

/** Clones of the children of the element `selector` finds (a desktop menu's links). */
function cloneChildren(selector: string) {
  return [...$(selector).children].map((child) => child.cloneNode(true));
}

/**
 * "This page": the copy-URL and JSON actions, with the icons of the desktop's buttons. Only a
 * listing has them (a status page's path is not a folder), so elsewhere the div stays empty.
 */
function makePageActions() {
  const pageActions = document.createElement("div");
  const copyUrlButton = document.querySelector("#listing-copy-url svg");
  const jsonLink = document.querySelector("#listing-json-link svg");
  if (copyUrlButton && jsonLink) {
    pageActions.innerHTML =
      '<button type="button" class="phone-menu__copy-url">' +
      `${copyUrlButton.outerHTML}<span>Copy URL</span>` +
      "</button>" +
      `<a href="/json${location.pathname}">${jsonLink.outerHTML}<span>Open as JSON</span></a>`;
  }
  return pageActions;
}

/** The sheet's footer: the theme switch, and the Support us link (`supportLink`, restyled). */
function makeFooter(supportLink: HTMLAnchorElement) {
  const footer = document.createElement("div");
  footer.className = "phone-menu__footer";
  const sunIcon = $("#nav-theme-toggle .theme-icon-sun").outerHTML;
  const moonIcon = $("#nav-theme-toggle .theme-icon-moon").outerHTML;
  const supportIcon = supportLink.querySelector("svg")!.outerHTML;
  footer.innerHTML =
    '<div class="phone-menu__theme" role="group" aria-label="Theme">' +
    `<button type="button" data-theme="light">${sunIcon}Light</button>` +
    `<button type="button" data-theme="dark">${moonIcon}Dark</button>` +
    "</div>" +
    `<a class="support-button" href="${supportLink.href}" target="_blank" rel="noopener">` +
    `${supportIcon}Support us</a>`;
  return footer;
}

/**
 * The search row. Search sits first: the phone nav has no search button of its own (the bar never
 * reshuffles).
 */
function makeSearchRow() {
  const row = document.createElement("button");
  row.type = "button";
  row.className = "phone-menu__search";
  row.innerHTML = `${$("#hero-search-box>svg").outerHTML}<span></span>`;
  row.onclick = openSearch;
  return row;
}

/** Closes the sheet and focuses the search inside this same tap, so iOS raises the keyboard. */
function openSearch() {
  toggleMenuSheet(false, false, true);
  if (typeof window.openRawSearch === "function") {
    window.openRawSearch();
  } else {
    $("#hero-search-input").focus({ preventScroll: true });
  }
}

/** A titled section of the sheet: `title` over a div of class `className` holding `items`. */
function makeSection(title: string, className: string, items: Node[]) {
  const section = document.createElement("section");
  section.innerHTML = `<h3>${title}</h3><div class="${className}"></div>`;
  const itemsContainer = section.lastChild as Element;
  itemsContainer.append(...items);
  return section;
}

/** The sheet's handlers: the theme switch, Copy URL, the links and Tab. */
function wireSheet() {
  themeButtons = sheet.querySelectorAll<HTMLButtonElement>(".phone-menu__theme button");
  sheet.querySelector<HTMLElement>(".phone-menu__theme")!.onclick = onThemeClick;

  const copyButton = sheet.querySelector<HTMLElement>(".phone-menu__copy-url");
  if (copyButton) {
    copyButton.onclick = () => copyUrl(copyButton);
  }

  sheet.addEventListener("click", closeOnLinkClick);
  sheet.addEventListener("keydown", keepTabInSheet);
}

/** A theme button that is not pressed yet switches the theme. */
function onThemeClick(event: MouseEvent) {
  const button = (event.target as Element).closest("button");
  if (button && button.getAttribute("aria-pressed") === "false") {
    setTheme(button.dataset.theme === "dark");
    markTheme();
  }
}

/** The theme buttons show which theme is on with aria-pressed. */
function markTheme() {
  themeButtons.forEach((button) =>
    button.setAttribute(
      "aria-pressed",
      String((button.dataset.theme === "dark") === rootElement.classList.contains("is-dark-theme")),
    ),
  );
}

const COPIED_LABEL_MS = 1500;

/** Copies the page's address, and says so on the button for a moment. */
function copyUrl(copyButton: HTMLElement) {
  return navigator.clipboard.writeText(location.href).then(() => {
    copyButton.lastChild!.textContent = "Copied";
    setTimeout(() => {
      copyButton.lastChild!.textContent = "Copy URL";
    }, COPIED_LABEL_MS);
  });
}

/** Following a link closes the sheet. */
function closeOnLinkClick(event: MouseEvent) {
  if ((event.target as Element).closest("a[href]")) {
    toggleMenuSheet(false);
  }
}

/** Tab keeps the focus inside the sheet and its button, wrapping around at either end. */
function keepTabInSheet(event: KeyboardEvent) {
  if (event.key !== "Tab") {
    return;
  }

  const focusables = [menuButton, ...sheet.querySelectorAll<HTMLElement>("a[href],button")];
  const focusedIndex = focusables.indexOf(document.activeElement as HTMLElement);
  if (event.shiftKey ? focusedIndex <= 0 : focusedIndex === focusables.length - 1) {
    event.preventDefault();
    focusables[event.shiftKey ? focusables.length - 1 : 0].focus();
  }
}

/**
 * Opens the sheet over the page. The theme can change while the sheet is closed (the system,
 * another tab), and so can the search's placeholder ("Search in <folder>"): refreshSheet() reads
 * both first.
 */
function showSheet(fromKeyboard?: boolean) {
  $("#nav-search").classList.remove("is-open");
  closeDropdowns();
  const focusedElement = document.activeElement as HTMLElement | null;
  focusedElement?.blur?.();
  refreshSheet();

  sheet.hidden = false;
  sheet.scrollTop = 0;
  void sheet.offsetWidth; // force a layout, so the fade-in starts from the hidden state
  rootElement.classList.add("is-phone-menu-open");
  if (fromKeyboard) {
    sheet.querySelector<HTMLElement>("a[href],button")?.focus();
  }
}

/** Marks the current theme, and labels the search row from the search's placeholder. */
function refreshSheet() {
  markTheme();
  const placeholderMatch = /^(Search in )(.+)$/.exec(
    $<HTMLInputElement>("#hero-search-input").placeholder,
  );
  const searchLabel = searchRow.lastChild as Element;
  if (placeholderMatch) {
    searchLabel.innerHTML = `${placeholderMatch[1]}<b>${escapeHtml(placeholderMatch[2])}</b>`;
  } else {
    const placeholder = $<HTMLInputElement>("#hero-search-input").placeholder;
    searchLabel.innerHTML = escapeHtml(placeholder || "Search");
  }
}

/**
 * Closes the sheet with a fade, or at once with `instant` (the Search row hands straight over to
 * the keyboard).
 */
function hideSheet(fromKeyboard?: boolean, instant?: boolean) {
  if (instant) {
    rootElement.classList.add("is-phone-menu-instant-close");
    sheet.hidden = true;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => rootElement.classList.remove("is-phone-menu-instant-close")),
    );
  } else {
    // Hide the sheet after the fade-out.
    hideTimer = setTimeout(() => {
      sheet.hidden = true;
    }, 250);
  }

  rootElement.classList.remove("is-phone-menu-open");
  if (fromKeyboard) {
    menuButton.focus();
  }
}

/** Only the phone's icon-only button needs a name of its own; on desktop it reads "Projects". */
function updateButtonName() {
  if (phoneLayout.matches) {
    const isOpen = rootElement.classList.contains("is-phone-menu-open");
    menuButton.setAttribute("aria-label", isOpen ? "Close menu" : "Menu");
  } else {
    menuButton.removeAttribute("aria-label");
  }
}

/** Escape closes the sheet, and puts the focus back on the menu button. */
function closeOnEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && rootElement.classList.contains("is-phone-menu-open")) {
    toggleMenuSheet(false, true);
  }
}

/** Leaving the phone layout closes the sheet; the button's name follows the layout. */
function onLayoutChange() {
  if (!phoneLayout.matches) {
    toggleMenuSheet(false);
  }
  updateButtonName();
}
