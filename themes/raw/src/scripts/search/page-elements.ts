// The page elements the search dialog works on, and what the page hands it (the search context).
// All of them are set once, by bindElements() when the dialog starts. The other files read them
// through the functions below.
import { $ } from "../shared/dom.ts";
import type { SearchContext } from "./search-context.ts";

let context: SearchContext;
let heroField: HTMLInputElement;
let navField: HTMLInputElement;
let navSearchElement: HTMLElement;
let resultsCardElement: HTMLElement;
let mainOfPage: HTMLElement;

/** Keeps what the page hands the search, and finds the elements the search works on. */
export function bindElements(contextFromPage: SearchContext) {
  context = contextFromPage;
  [heroField, navField, navSearchElement, resultsCardElement, mainOfPage] = [
    "#hero-search-input",
    "#nav-search-input",
    "#nav-search",
    "#search-results",
    "main",
  ].map($) as [HTMLInputElement, HTMLInputElement, HTMLElement, HTMLElement, HTMLElement];
}

/** What the page hands the search when it loads it (search-context.ts). */
export const searchContext = () => context;

/** The search field in the page's hero (#hero-search-input). */
export const heroInput = () => heroField;

/** The search field in the top navigation bar (#nav-search-input). */
export const navInput = () => navField;

/** The nav bar's search: its field and the options panel that opens under it (#nav-search). */
export const navSearch = () => navSearchElement;

/**
 * The results card (#search-results), shown in place of the folder listing while there is a search.
 */
export const resultsCard = () => resultsCardElement;

/** The page's <main> element. */
export const mainElement = () => mainOfPage;

/** The query as typed in the hero field, trimmed. Both fields always hold the same text. */
export const queryText = () => heroField.value.trim();

/**
 * The search field in use: the nav one once the hero has scrolled away (nav class
 * 'has-mini-search').
 */
export const activeInput = () =>
  document.activeElement === navField || $("#nav").classList.contains("has-mini-search")
    ? navField
    : heroField;
