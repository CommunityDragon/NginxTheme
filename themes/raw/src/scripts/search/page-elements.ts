// The page elements the search dialog works on, and what the page hands it (the search context).
// All of them are set once, by bindElements() when the dialog starts, and only read afterwards.
import { $ } from "../shared/dom.ts";
import type { SearchContext } from "./search-context.ts";

/** What the page hands the search when it loads it (search-context.ts). */
export let searchContext: SearchContext;

/** The search field in the page's hero (#hero-search-input). */
export let heroInput: HTMLInputElement;
/** The search field in the top navigation bar (#nav-search-input). */
export let navInput: HTMLInputElement;
/** The nav bar's search: its field and the options panel that opens under it (#nav-search). */
export let navSearch: HTMLElement;
/**
 * The results card (#search-results), shown in place of the folder listing while there is a search.
 */
export let resultsCard: HTMLElement;
/** The page's <main> element. */
export let mainElement: HTMLElement;

/** Keeps what the page hands the search, and finds the elements the search works on. */
export function bindElements(context: SearchContext) {
  searchContext = context;
  [heroInput, navInput, navSearch, resultsCard, mainElement] = [
    "#hero-search-input",
    "#nav-search-input",
    "#nav-search",
    "#search-results",
    "main",
  ].map($) as [HTMLInputElement, HTMLInputElement, HTMLElement, HTMLElement, HTMLElement];
}

/** The query as typed in the hero field, trimmed. Both fields always hold the same text. */
export const queryText = () => heroInput.value.trim();

/**
 * The search field in use: the nav one once the hero has scrolled away (nav class
 * 'has-mini-search').
 */
export const activeInput = () =>
  document.activeElement === navInput || $("#nav").classList.contains("has-mini-search")
    ? navInput
    : heroInput;
