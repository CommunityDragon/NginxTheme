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

/** The context the search starts with (loadSearchWhenIdle). */
let searchContext: SearchContext;
/** The search chunk, once it has been asked for. */
let searchModule: Promise<typeof import("../../search/search.ts")> | undefined;
/** Whether the page has a folder listing's table, whose filter the F shortcut goes to. */
let hasListingTable = false;

/**
 * Loads the search with `context`, and wires the shortcuts to it.
 *
 * @param listingTable the folder listing's table (from initListing), or null when the page has
 *   none. The F shortcut only works with a table, since the filter belongs to it.
 */
export function loadSearchWhenIdle(context: SearchContext, listingTable: HTMLTableElement | null) {
  searchContext = context;
  hasListingTable = listingTable !== null;

  // Browsers without requestIdleCallback load it in the next task instead (setTimeout).
  const scheduleLoad = window.requestIdleCallback || setTimeout;
  scheduleLoad(loadSearch);
  for (const searchArea of [$("#hero-search"), $("#nav-search")]) {
    searchArea.addEventListener("pointerenter", loadSearch, { once: true });
    searchArea.addEventListener("focusin", loadSearch, { once: true });
  }

  window.openRawSearch = openSearchFromMenu;
  $("#nav-search-box").addEventListener("click", onNavSearchClick);
  addEventListener("keydown", onShortcutKey);
}

/** Loads the search chunk and starts the search, the first time it is called. */
function loadSearch() {
  searchModule ||= import("../../search/search.ts").then((loaded) => {
    loaded.init(searchContext);
    return loaded;
  });
  return searchModule;
}

/**
 * Search from anywhere, for the phone menu's Search row (window.openRawSearch). It is called inside
 * the tap, so iOS raises the keyboard. Focus goes to the nav field where it shows. Otherwise it
 * goes to the hero field, with the page put back at the top at once (the closing menu sheet covers
 * the jump), so the query stays in view above its results.
 */
function openSearchFromMenu() {
  loadSearch();
  const navInput = $("#nav-search-input");
  if (navBar.classList.contains("has-mini-search") && navInput.offsetParent) {
    navInput.focus();
    return;
  }
  if (scrollY > 0) {
    scrollTo({ top: 0 });
  }
  $("#hero-search-input").focus({ preventScroll: true });
}

/**
 * On phones the nav search is an icon. A tap opens it as a field across the nav, right where you
 * are. Adding the class shows the field, so it can take focus within the same tap.
 */
function onNavSearchClick(event: MouseEvent) {
  const navSearch = $("#nav-search");

  // The opened field's close button (#nav-search-close): close it again.
  if ((event.target as Element).closest("#nav-search-close")) {
    event.preventDefault();
    navSearch.classList.remove("is-open");
    $("#nav-search-input").blur();
    return;
  }

  // Already open, or the hero is still in view (no nav search yet): nothing to do.
  if (navSearch.classList.contains("is-open") || !navBar.classList.contains("has-mini-search")) {
    return;
  }

  navSearch.classList.add("is-open");
  if ($("#nav-search-input").offsetParent) {
    $("#nav-search-input").focus();
  } else {
    focusSearch();
  }
}

/**
 * Goes to the search field you can see: the hero one, or the nav one once the hero has scrolled
 * away (nav class "has-mini-search"). If the nav field is hidden (a phone, where the nav search is
 * only an icon), scrolls back up to the hero one.
 */
function focusSearch() {
  const navInput = $("#nav-search-input");
  if (navBar.classList.contains("has-mini-search") && navInput.offsetParent) {
    navInput.focus();
    return;
  }
  if (navBar.classList.contains("has-mini-search")) {
    scrollTo({ top: 0 });
  }
  $("#hero-search-input").focus();
}

/** "/" and Ctrl/Cmd+K go to the search; F goes to the listing's filter. */
function onShortcutKey(event: KeyboardEvent) {
  // Shortcuts are plain letters, so they are off while the user is typing somewhere.
  const target = event.target as HTMLElement;
  const isTyping = /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable;
  const hasModifier = event.ctrlKey || event.metaKey;
  const isSearchKey =
    (event.key === "/" && !isTyping && !hasModifier) || (event.key === "k" && hasModifier);
  // F works in a folder listing, not on the home page.
  const isFilterKey =
    event.key === "f" &&
    !isTyping &&
    !hasModifier &&
    !event.altKey &&
    hasListingTable &&
    pathSegments.length > 0;

  if (isSearchKey) {
    event.preventDefault();
    focusSearch();
  } else if (isFilterKey) {
    event.preventDefault();
    $("#listing-filter-input").focus();
  }
}
