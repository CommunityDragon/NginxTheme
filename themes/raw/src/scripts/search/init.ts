// Wiring the search to the page, once, when the search chunk loads.
//
// In order: the search's stylesheet; the two search fields and their option pills (the hero's,
// and the copy in the nav search's panel); the keyboard; the results card's buttons and the
// Display menu; and finally the search as it was, when coming back to this page from a result.
// init() lists these steps; each is a function below it, in the order it calls them.

import css from "../../styles/search.css?inline";
import { $ } from "../shared/dom.ts";
import { choosePathView, chooseResultLimit, type PathView } from "./display-settings.ts";
import { adjacentRow } from "./observe.ts";
import {
  activeInput,
  bindElements,
  heroInput,
  navInput,
  navSearch,
  resultsCard,
  searchContext,
} from "./page-elements.ts";
import { redrawShownAnswer, refocusOnNextAnswer } from "./results.ts";
import { toggleDisplayMenu, updateDisplayMenu } from "./results-head.ts";
import type { SearchContext } from "./search-context.ts";
import {
  currentScope,
  isRegexOn,
  moveSlidingHighlights,
  type SearchScope,
  setPatch,
  setRegex,
  setScope,
} from "./search-options.ts";
import { clearSearch, preloadPatch, scheduleSearch, showAllResults } from "./worker-client.ts";

/**
 * Whether this is a touch screen (no hover). Focusing a field there brings up the on-screen
 * keyboard, so the search avoids moving focus after a tap.
 */
const isTouchScreen = () => matchMedia("(hover:none)").matches;

/**
 * Wires the search to the page.
 *
 * @param context what the page hands the search (search-context.ts)
 */
export function init(context: SearchContext) {
  bindElements(context);
  addSearchStyles();
  addStatusLabels();
  fadeInThumbnails();

  const navPanel = copyOptionPillsToNavPanel();
  wireOptionPills(navPanel);
  keepFieldFocusedOnPillPress(navPanel);
  placeSlidingHighlightsWhenShown();
  keepNavPanelOpenWhileFocused();

  for (const field of [heroInput(), navInput()]) {
    wireSearchField(field);
  }
  wireClearButton();

  resultsCard().onkeydown = onResultsCardKey;
  resultsCard().onclick = onResultsCardClick;
  closeDisplayMenuWhenLeft();

  restoreSearch(context);
  startSearchOrPreload();
}

/** Adds the search's own stylesheet (styles/search.css) to the page. */
function addSearchStyles() {
  const styleElement = document.createElement("style");
  styleElement.textContent = css;
  document.head.append(styleElement);
}

/** Beside the progress bar along each field: the download or indexing progress, in words. */
function addStatusLabels() {
  for (const field of [heroInput(), navInput()]) {
    field.insertAdjacentHTML("afterend", '<span class="search-status" aria-hidden="true"></span>');
  }
}

/**
 * Thumbnails fade in once loaded (class "is-loaded"), rather than popping in. load and error
 * events don't bubble, so they are caught on the way down (capture: true).
 */
function fadeInThumbnails() {
  for (const eventType of ["load", "error"]) {
    resultsCard().addEventListener(eventType, markThumbnailLoaded, true);
  }
}

function markThumbnailLoaded(event: Event) {
  const target = event.target as Element;
  if (target.matches?.("img.file-icon")) {
    target.classList.add("is-loaded");
  }
}

/**
 * The nav search's panel (#nav-search-options) gets a copy of the option pills under the hero
 * search (#hero-search .search-options). Returns the panel.
 */
function copyOptionPillsToNavPanel() {
  const navPanel = $("#nav-search-options");
  navPanel.append($("#hero-search .search-options").cloneNode(true));
  return navPanel;
}

/** The option pills under each field. The hero's are wired first, then the nav panel's. */
function wireOptionPills(navPanel: HTMLElement) {
  $("#hero-search").addEventListener("click", (event) => onOptionPillClick(event, heroInput()));
  navPanel.addEventListener("click", (event) => onOptionPillClick(event, navInput()));
}

/**
 * A click on a pill changes that option and searches again at once.
 *
 * @param field the search field the pills belong to
 */
function onOptionPillClick(event: MouseEvent, field: HTMLInputElement) {
  const button = (event.target as Element).closest<HTMLElement>(
    "button[data-scope],button[data-patch],.search-options__regex",
  );
  if (!button) {
    return;
  }

  if (button.dataset.scope) {
    setScope(button.dataset.scope as SearchScope);
  } else if (button.dataset.patch) {
    setPatch(button.dataset.patch);
    preloadPatch();
  } else {
    setRegex(!isRegexOn());
  }
  scheduleSearch(0);

  // Put focus back in the field the options belong to. Not on a phone: there a tap leaves the
  // keyboard as it was (open while typing, closed while reading results).
  if (!isTouchScreen()) {
    field.focus();
  }
}

/**
 * Keep focus in the field while its option pills are used. A tap on a pill must not blur the
 * field first, or the options fold away under the finger before the tap lands.
 */
function keepFieldFocusedOnPillPress(navPanel: HTMLElement) {
  // The hero's pills first, then the nav panel's, the order the handlers were always set in.
  $("#hero-search .hero-search-options").onpointerdown = keepFocusOnButtonPress;
  navPanel.onpointerdown = keepFocusOnButtonPress;
}

function keepFocusOnButtonPress(event: PointerEvent) {
  if ((event.target as Element).closest("button")) {
    event.preventDefault();
  }
}

/**
 * The nav panel's pill groups are only laid out once the nav search shows, so their sliding
 * highlights are placed then (and again once the web fonts have loaded and widths changed).
 */
function placeSlidingHighlightsWhenShown() {
  navSearch().addEventListener("pointerenter", moveSlidingHighlights);
  navSearch().addEventListener("focusin", moveSlidingHighlights);
  document.fonts?.ready.then(moveSlidingHighlights);
}

/** The nav search's panel is open (class "is-open") while focus is anywhere inside the nav search. */
function keepNavPanelOpenWhileFocused() {
  navSearch().addEventListener("focusin", () => navSearch().classList.add("is-open"));
  navSearch().addEventListener("focusout", (event) => {
    if (!navSearch().contains(event.relatedTarget as Node | null)) {
      navSearch().classList.remove("is-open");
    }
  });
  if (navSearch().contains(document.activeElement)) {
    navSearch().classList.add("is-open");
  }
}

/** Typing, focus and keys in one of the two search fields. */
function wireSearchField(field: HTMLInputElement) {
  // The two fields always hold the same text: typing in one copies it to the other.
  field.oninput = () => {
    const otherField = field === heroInput() ? navInput() : heroInput();
    otherField.value = field.value;
    scheduleSearch();
  };

  // Start loading the patch's file list as soon as a field is focused.
  field.addEventListener("focus", preloadPatch);

  field.onkeydown = (event) => onFieldKey(event, field);
}

/** Enter, Down, Escape, Alt+R and Alt+L in a search field. */
function onFieldKey(event: KeyboardEvent, field: HTMLInputElement) {
  if (event.key === "Enter") {
    // Search at once, without the typing pause.
    event.preventDefault();
    scheduleSearch(0);
    // On a phone, Enter (the keyboard's Search key) closes the keyboard so the results get the
    // screen.
    if (isTouchScreen()) {
      field.blur();
    }
  } else if (event.key === "ArrowDown" && resultsCard().querySelector(".result-list__row")) {
    // Down arrow: into the results.
    event.preventDefault();
    resultsCard().querySelector<HTMLElement>(".result-list__row")!.focus();
  } else if (event.key === "Escape") {
    // Escape clears the search; in an empty field it leaves the field.
    if (field.value) {
      clearSearch();
    } else {
      field.blur();
    }
  } else if (event.altKey && event.code === "KeyR") {
    // Alt+R: regex on or off. event.code, since Alt changes the typed character on a Mac.
    event.preventDefault();
    setRegex(!isRegexOn());
    scheduleSearch(0);
  } else if (event.altKey && event.code === "KeyL" && searchContext().dir) {
    // Alt+L: this folder or the whole patch (only inside a folder).
    event.preventDefault();
    setScope(currentScope() === "folder" ? "patch" : "folder");
    scheduleSearch(0);
  }
}

/** The hero field's clear (X) button. */
function wireClearButton() {
  $("#hero-search-clear").onclick = () => {
    clearSearch();
    heroInput().focus();
  };
}

/** Keys inside the results card: the Display menu and moving between rows. */
function onResultsCardKey(event: KeyboardEvent) {
  const focused = document.activeElement;
  const openMenu = focused?.closest("#search-display .dropdown");
  const isUpOrDown = event.key === "ArrowDown" || event.key === "ArrowUp";

  if (event.key === "Escape") {
    closeMenuOrClearSearch();
  } else if (openMenu && /^(ArrowDown|ArrowUp|Home|End)$/.test(event.key)) {
    event.preventDefault();
    moveInDisplayMenu(openMenu, focused, event.key);
  } else if (openMenu && event.key === "Tab") {
    // Tab leaves the menu, closing it: Shift+Tab back to the Display button, Tab on to the
    // close button next to it.
    event.preventDefault();
    toggleDisplayMenu(false);
    const leaveTarget = event.shiftKey
      ? $("#search-display>.toolbar-button")
      : $("#search-results .results-header__back");
    leaveTarget.focus();
  } else if (focused?.matches("#search-display>.toolbar-button") && isUpOrDown) {
    // An arrow key on the Display button opens the menu, with focus on the chosen item.
    event.preventDefault();
    toggleDisplayMenu(true, true);
  } else if (focused?.classList.contains("result-list__row") && isUpOrDown) {
    event.preventDefault();
    moveBetweenRows(focused, event.key === "ArrowDown");
  }
}

/**
 * Escape closes the Display menu and puts focus back on its button. With the menu closed, it
 * clears the search and goes back to the field.
 */
function closeMenuOrClearSearch() {
  if (toggleDisplayMenu(false)) {
    $("#search-display>.toolbar-button").focus();
    return;
  }
  clearSearch();
  activeInput().focus();
}

/**
 * In the menu: the arrow keys move between items (wrapping around), Home and End jump to the
 * first and last.
 */
function moveInDisplayMenu(openMenu: Element, focused: Element | null, key: string) {
  const menuItems = [...openMenu.querySelectorAll("button")];
  const focusedIndex = menuItems.indexOf(focused as HTMLButtonElement);
  const lastIndex = menuItems.length - 1;

  let nextIndex: number;
  if (key === "Home") {
    nextIndex = 0;
  } else if (key === "End") {
    nextIndex = lastIndex;
  } else {
    // Adding the length minus one steps back one place without going below zero.
    const step = key === "ArrowDown" ? 1 : menuItems.length - 1;
    nextIndex = (focusedIndex + step) % menuItems.length;
  }
  menuItems[nextIndex].focus();
}

/** Up and down move between result rows. Up from the first row goes back to the field. */
function moveBetweenRows(focused: Element, downward: boolean) {
  const nextRow = adjacentRow(focused, downward);
  if (nextRow) {
    nextRow.focus();
  } else if (!downward) {
    activeInput().focus();
  }
}

/**
 * Clicks on the results card's buttons. event.detail is the click count, which is 0 when the
 * button was pressed with the keyboard.
 */
function onResultsCardClick(event: MouseEvent) {
  const button = (event.target as Element).closest("button");
  if (!button) {
    return;
  }

  const fromKeyboard = !event.detail;
  if (button.matches(".results-header__back")) {
    // "Back to folder": clear the search. Focus goes to the field, except on a phone, where that
    // would raise the keyboard.
    clearSearch();
    if (!isTouchScreen()) {
      activeInput().focus();
    }
  } else if (button.matches(".result-list__search-global,.results-header__show-all")) {
    searchForMore(button, fromKeyboard);
  } else if (button.matches("#search-display>.toolbar-button")) {
    // The Display button. From the keyboard, focus goes into the menu.
    toggleDisplayMenu(!(button.parentNode as Element).classList.contains("is-open"), fromKeyboard);
  } else if (button.dataset.pathView) {
    // A path view in the Display menu: remember it and redraw the results.
    choosePathView(button.dataset.pathView as PathView);
    updateDisplayMenu();
    redrawShownAnswer();
  } else if (button.dataset.limit) {
    // A result limit in the Display menu: remember it and search again.
    chooseResultLimit(Number(button.dataset.limit));
    updateDisplayMenu();
    scheduleSearch(0);
  }
}

/**
 * "Search the whole patch" (.result-list__search-global) and "Show all"
 * (.results-header__show-all). Both buttons disappear when the answer they ask for arrives; when
 * pressed with the keyboard, showAnswer() then moves focus on.
 */
function searchForMore(button: HTMLButtonElement, fromKeyboard: boolean) {
  refocusOnNextAnswer(fromKeyboard);
  if (button.matches(".result-list__search-global")) {
    setScope("patch");
    scheduleSearch(0);
  } else {
    showAllResults();
  }
}

/**
 * The Display menu closes on a press anywhere outside it, and when it was opened with the mouse
 * and then tabbed away from, as focus leaves it.
 */
function closeDisplayMenuWhenLeft() {
  addEventListener("pointerdown", (event) => {
    if (!(event.target as Element).closest?.("#search-display")) {
      toggleDisplayMenu(false);
    }
  });
  resultsCard().addEventListener("focusout", (event) => {
    const focusTarget = event.relatedTarget as Element | null;
    if (focusTarget && !focusTarget.closest("#search-display")) {
      toggleDisplayMenu(false);
    }
  });
}

/**
 * Sets the options the search starts with: this page's patch, this folder (at the top of a patch,
 * or outside one, there is no folder to search in) and no regex. Back from a result, it restores
 * the search from the history entry instead (see scheduleSearch()).
 */
function restoreSearch(context: SearchContext) {
  let startPatch = context.patch;
  let startScope: SearchScope = context.dir ? "folder" : "patch";
  let startRegex = false;

  const savedSearch = history.state;
  if (savedSearch?.q) {
    navInput().value = savedSearch.q;
    heroInput().value = savedSearch.q;
    if (savedSearch.p) {
      startPatch = savedSearch.p;
    }
    if (savedSearch.s === "folder" || savedSearch.s === "patch") {
      startScope = savedSearch.s;
    }
    startRegex = Boolean(savedSearch.rx);
  }

  setPatch(startPatch);
  setScope(startScope);
  setRegex(startRegex);
}

/** Search for what is in the field, or start loading the file list if a field already has focus. */
function startSearchOrPreload() {
  if (heroInput().value.trim()) {
    scheduleSearch(0);
  } else if (document.activeElement === heroInput() || document.activeElement === navInput()) {
    preloadPatch();
  }
}
