// The phone menu. On a phone the projects button (#nav-projects-button) is a menu button that opens
// a full-screen sheet (#phone-menu) under the nav in place of the desktop dropdowns. The sheet
// holds a search row, the games, projects and community links, actions for this page and the theme
// switch, with "Support us" at the bottom. It is built on the first open, from clones of the
// desktop menus' links.
//
// The classes on <html>: "is-phone-menu-open" while the sheet is open (parts/nav-phone-menu.css
// fades it in), and "is-phone-menu-instant-close" for the two frames of an instant close, which
// turns that fade off.

import { $ } from "../../shared/dom.ts";
import { navBar, rootElement } from "../../shared/page.ts";
import { escapeHtml } from "../../shared/text.ts";
import { phoneLayout } from "./phone-breakpoint.ts";
import { updateNavLooks } from "./scroll-look.ts";
import { setTheme } from "./theme-toggle.ts";

/**
 * Opens the sheet (`open` true), closes it (false), or with no `open` switches it. `fromKeyboard`:
 * the keyboard asked, so the focus moves into the sheet, or back to the button on closing.
 * `instant`: closes it at once, with no fade. Does nothing before initPhoneMenu() has run.
 */
export let toggleMenuSheet: (open?: boolean, fromKeyboard?: boolean, instant?: boolean) => void =
  () => {};

/** Closes the nav's dropdowns as the sheet opens; menus.ts provides it with setCloseDropdowns(). */
let closeDropdowns = () => {};

/** Lets menus.ts hand over the function that closes its dropdowns. */
export const setCloseDropdowns = (close: () => void) => (closeDropdowns = close);

/** Sets up the menu button's sheet; the sheet itself is built on the first open. */
export function initPhoneMenu() {
  const menuButton = $("#nav-projects-button");
  let sheet: HTMLElement;
  let hideTimer = 0;
  // Brings the sheet up to date before it opens; buildSheet() fills it in.
  let refreshSheet = () => {};

  /** Clones of the children of the element `selector` finds (a desktop menu's links). */
  const cloneChildren = (selector: string) =>
    [...$(selector).children].map((child) => child.cloneNode(true));

  /** Builds the sheet and its handlers, and puts it in the page right after the nav. */
  const buildSheet = () => {
    sheet = document.createElement("div");
    sheet.id = "phone-menu";
    sheet.hidden = true;
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "Menu");

    /** A titled section of the sheet: `title` over a div of class `className` holding `items`. */
    const makeSection = (title: string, className: string, items: Node[]) => {
      const section = document.createElement("section");
      section.innerHTML = `<h3>${title}</h3><div class="${className}"></div>`;
      const itemsContainer = section.lastChild as Element;
      itemsContainer.append(...items);
      return section;
    };

    // The links menu ends with the Support us link, which goes to the footer instead.
    const communityLinks = cloneChildren("#nav-links-menu");
    const supportLink = communityLinks.pop() as HTMLAnchorElement;
    // "This page": the copy-URL and JSON actions, with the icons of the desktop's buttons. Only a
    // listing has them (a status page's path is not a folder).
    const pageActions = document.createElement("div");
    const copyUrlButton = document.querySelector("#listing-copy-url svg");
    const jsonLink = document.querySelector("#listing-json-link svg");
    if (copyUrlButton && jsonLink)
      pageActions.innerHTML =
        '<button type="button" class="phone-menu__copy-url">' +
        `${copyUrlButton.outerHTML}<span>Copy URL</span>` +
        "</button>" +
        `<a href="/json${location.pathname}">${jsonLink.outerHTML}<span>Open as JSON</span></a>`;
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

    // Search sits first: the phone nav has no search button of its own (the bar never reshuffles).
    // It closes the sheet and focuses the search inside this same tap, so iOS raises the keyboard.
    const searchRow = document.createElement("button");
    searchRow.type = "button";
    searchRow.className = "phone-menu__search";
    searchRow.innerHTML = `${$("#hero-search-box>svg").outerHTML}<span></span>`;
    searchRow.onclick = () => {
      toggleMenuSheet(false, false, true);
      if (typeof window.openRawSearch === "function") window.openRawSearch();
      else $("#hero-search-input").focus({ preventScroll: true });
    };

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
    for (const element of sheet.querySelectorAll("[id]")) element.removeAttribute("id");

    // The theme buttons show which theme is on with aria-pressed.
    const themeButtons = sheet.querySelectorAll<HTMLButtonElement>(".phone-menu__theme button");
    const markTheme = () =>
      themeButtons.forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          String(
            (button.dataset.theme === "dark") === rootElement.classList.contains("is-dark-theme"),
          ),
        ),
      );

    // The theme can change while the sheet is closed (the system, another tab), and so can the
    // search's placeholder ("Search in <folder>"): read both on each open.
    refreshSheet = () => {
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
    };

    sheet.querySelector<HTMLElement>(".phone-menu__theme")!.onclick = (event) => {
      const button = (event.target as Element).closest("button");
      if (button && button.getAttribute("aria-pressed") === "false") {
        setTheme(button.dataset.theme === "dark");
        markTheme();
      }
    };

    const copyButton = sheet.querySelector<HTMLElement>(".phone-menu__copy-url");
    if (copyButton)
      copyButton.onclick = () =>
        navigator.clipboard.writeText(location.href).then(() => {
          copyButton.lastChild!.textContent = "Copied";
          setTimeout(() => {
            copyButton.lastChild!.textContent = "Copy URL";
          }, 1500);
        });

    // Following a link closes the sheet.
    sheet.addEventListener("click", (event) => {
      if ((event.target as Element).closest("a[href]")) toggleMenuSheet(false);
    });
    // Tab keeps the focus inside the sheet and its button, wrapping around at either end.
    sheet.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const focusables = [menuButton, ...sheet.querySelectorAll<HTMLElement>("a[href],button")];
      const focusedIndex = focusables.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey ? focusedIndex <= 0 : focusedIndex === focusables.length - 1) {
        event.preventDefault();
        focusables[event.shiftKey ? focusables.length - 1 : 0].focus();
      }
    });
  };

  // instant: the sheet goes at once, no fade (the Search row hands straight over to the keyboard).
  toggleMenuSheet = (
    open = !rootElement.classList.contains("is-phone-menu-open"),
    fromKeyboard,
    instant,
  ) => {
    if (open === rootElement.classList.contains("is-phone-menu-open")) return;
    if (open && !sheet) buildSheet();
    clearTimeout(hideTimer);
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close menu" : "Menu");
    if (open) {
      $("#nav-search").classList.remove("is-open");
      closeDropdowns();
      const focusedElement = document.activeElement as HTMLElement | null;
      focusedElement?.blur?.();
      refreshSheet();
      sheet.hidden = false;
      sheet.scrollTop = 0;
      void sheet.offsetWidth; // force a layout, so the fade-in starts from the hidden state
      rootElement.classList.add("is-phone-menu-open");
      if (fromKeyboard) sheet.querySelector<HTMLElement>("a[href],button")?.focus();
    } else {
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
      if (fromKeyboard) menuButton.focus();
    }
    updateNavLooks();
  };

  // Only the phone's icon-only button needs a name of its own; on desktop it reads "Projects".
  const updateButtonName = () => {
    if (phoneLayout.matches) {
      const isOpen = rootElement.classList.contains("is-phone-menu-open");
      menuButton.setAttribute("aria-label", isOpen ? "Close menu" : "Menu");
    } else {
      menuButton.removeAttribute("aria-label");
    }
  };
  updateButtonName();
  addEventListener("keydown", (event) => {
    if (event.key === "Escape" && rootElement.classList.contains("is-phone-menu-open"))
      toggleMenuSheet(false, true);
  });
  // Leaving the phone layout closes the sheet.
  phoneLayout.addEventListener("change", () => {
    if (!phoneLayout.matches) toggleMenuSheet(false);
    updateButtonName();
  });
}
