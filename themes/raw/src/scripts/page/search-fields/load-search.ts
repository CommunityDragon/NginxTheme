// Loads the search (search/search.ts, a chunk of its own) and provides the ways to reach it.
// Called by page/page.ts once the page shows (see search-fields.ts).
//
// The chunk loads once the page is idle, or sooner when a search field is hovered or focused.
// Keyboard shortcuts: "/" and Ctrl/Cmd+K go to the search field you can see, and F goes to the
// listing's filter. The phone menu's Search row (page/nav/phone-menu.ts) calls
// window.openRawSearch.

import type { SearchContext } from "../../search/search-context.ts";
import { $ } from "../../shared/dom.ts";
import { navBar, pathSegments } from "../../shared/page.ts";

/**
 * Loads the search with `context`, and wires the shortcuts to it.
 *
 * @param listingTable the folder listing's table (from initListing), or null when the page has
 *   none. The F shortcut only works with a table, since the filter belongs to it.
 */
export function loadSearchWhenIdle(context: SearchContext, listingTable: HTMLTableElement | null) {
  /** The search chunk, once it has been asked for. */
  let searchModule: Promise<typeof import("../../search/search.ts")> | undefined;

  /** Loads the search chunk and starts the search, the first time it is called. */
  const loadSearch = () => {
    searchModule ||= import("../../search/search.ts").then((loaded) => {
      loaded.init(context);
      return loaded;
    });
    return searchModule;
  };

  // Browsers without requestIdleCallback load it in the next task instead (setTimeout).
  const scheduleLoad = window.requestIdleCallback || setTimeout;
  scheduleLoad(loadSearch);
  for (const searchArea of [$("#hero-search"), $("#nav-search")]) {
    searchArea.addEventListener("pointerenter", loadSearch, { once: true });
    searchArea.addEventListener("focusin", loadSearch, { once: true });
  }

  // "/" goes to the search field you can see: the hero one, or the nav one once the hero has
  // scrolled away (nav class "has-mini-search"). If the nav field is hidden (a phone, where the nav
  // search is only an icon), scroll back up to the hero one.
  const focusSearch = () => {
    const navInput = $("#nav-search-input");
    if (navBar.classList.contains("has-mini-search") && navInput.offsetParent)
      return navInput.focus();
    if (navBar.classList.contains("has-mini-search")) scrollTo({ top: 0 });
    $("#hero-search-input").focus();
  };

  // Search from anywhere, for the phone menu's Search row. It is called inside the tap, so iOS
  // raises the keyboard. Focus goes to the nav field where it shows. Otherwise it goes to the hero
  // field, with the page put back at the top at once (the closing menu sheet covers the jump), so
  // the query stays in view above its results.
  window.openRawSearch = () => {
    loadSearch();
    const navInput = $("#nav-search-input");
    if (navBar.classList.contains("has-mini-search") && navInput.offsetParent)
      return navInput.focus();
    if (scrollY > 0) scrollTo({ top: 0 });
    $("#hero-search-input").focus({ preventScroll: true });
  };

  // On phones the nav search is an icon. A tap opens it as a field across the nav, right where
  // you are. Adding the class shows the field, so it can take focus within the same tap.
  $("#nav-search-box").addEventListener("click", (event) => {
    const navSearch = $("#nav-search");

    // The opened field's close button (#nav-search-close): close it again.
    if ((event.target as Element).closest("#nav-search-close")) {
      event.preventDefault();
      navSearch.classList.remove("is-open");
      return $("#nav-search-input").blur();
    }

    // Already open, or the hero is still in view (no nav search yet): nothing to do.
    if (navSearch.classList.contains("is-open") || !navBar.classList.contains("has-mini-search"))
      return;

    navSearch.classList.add("is-open");
    $("#nav-search-input").offsetParent ? $("#nav-search-input").focus() : focusSearch();
  });

  addEventListener("keydown", (event) => {
    // Shortcuts are plain letters, so they are off while the user is typing somewhere.
    const isTyping =
      /^(INPUT|TEXTAREA|SELECT)$/.test((event.target as HTMLElement).tagName) ||
      (event.target as HTMLElement).isContentEditable;

    if (
      (event.key === "/" && !isTyping && !event.ctrlKey && !event.metaKey) ||
      (event.key === "k" && (event.ctrlKey || event.metaKey))
    ) {
      // "/" or Ctrl/Cmd+K: go to the search.
      event.preventDefault();
      focusSearch();
    } else if (
      event.key === "f" &&
      !isTyping &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      listingTable &&
      pathSegments.length
    ) {
      // F: go to the listing's filter (#listing-filter-input). Not on the home page.
      event.preventDefault();
      $("#listing-filter-input").focus();
    }
  });
}
