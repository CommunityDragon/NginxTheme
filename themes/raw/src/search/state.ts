// The search dialog's shared state, and the page elements it works on.
//
// Everything that more than one search module changes lives in the `state` object, so a change
// always reads the same way (`state.patch = …`) whichever module makes it. Things that are set
// once and only read afterwards (the search context and the page elements here, the observers in
// observe.ts) are plain module bindings instead.
import { $ } from '../lib/dom.ts'
import type { SearchContext } from '../shared/search-context.ts'
import type { FromWorker } from '../shared/worker-protocol.ts'
import { RESULT_LIMITS, pickValid, VIEWS } from './constants.ts'

/** The worker's answer to a query (see shared/worker-protocol.ts). */
export type SearchAnswer = Extract<FromWorker, { t: 'r' }>

/**
 * How far along a patch's file list is, as the worker reports it. First the download (`got`
 * bytes so far, out of `total`, which is 0 when the server doesn't say), then the index:
 * being built, ready, or failed (with an error message in `msg`).
 */
export type PatchProgress =
  | { phase: 'dl'; got: number; total: number }
  | { phase: 'build' | 'ready' | 'error'; msg?: string }

/**
 * An element of the result list (a block set, a block, a row or a folder heading), with two flags
 * that observe.ts sets on it:
 * - `on`: this block set or block is on screen, so its children are being watched;
 * - `ic`: this row or folder heading already has its icon and match highlights.
 */
export type ResultPart = HTMLElement & { on?: boolean; ic?: number }

/** An IntersectionObserver entry for one of the result list's parts. */
export type ResultPartEntry = IntersectionObserverEntry & { target: ResultPart }

/** The search's shared state. The property names are short because they ship as they are. */
interface SearchState {
  /** The Display menu's path view, a key of VIEWS. Remembered in localStorage.sv. */
  view: string
  /** The Display menu's result limit, one of RESULT_LIMITS. Remembered in localStorage.sn. */
  limit: number
  /**
   * The search key (searchKey()) that "Show all" was pressed for. That search is sent without a
   * limit. init.ts sets it; clearing the search (status.ts) resets it.
   */
  all: string
  /** The patch being searched. Taken from the page (init.ts), changed by the patch pills (controls.ts). */
  patch: string
  /** The scope: 'l' searches this folder and its subfolders, 'g' the whole patch. */
  scope: string
  /** Whether the query is a regular expression. */
  regex: boolean
  /**
   * The id of the newest query sent to the worker (worker-client.ts). Only the answer with this id
   * is shown. Clearing the search (status.ts) increments it, so an answer still on its way is
   * dropped.
   */
  seq: number
  /** The debounce timer for the next query (worker-client.ts). */
  timer: number
  /** The answer shown now, with the query text, regex flag and patch it answers (results.ts). */
  res: (SearchAnswer & { q: string; regex: boolean; patch: string }) | null
  /**
   * The request key of the newest query sent (worker-client.ts). Asking for the same thing again,
   * such as Enter after typing or an added trailing space, sends nothing.
   */
  sent: string
  /** "Pending": a query has been sent and its answer hasn't arrived yet. */
  pend: boolean
  /** The fraction of the results drawn so far, from 0 to 1. The progress bar shows it while drawing. */
  drawn: number
  /** When the current results started drawing, as a performance.now() time (draw.ts). */
  drawT: number
  /** The timer that ends the results card's slide-in animation (results-head.ts). */
  inT: number
  /**
   * "Search the whole patch" or "Show all" was pressed with the keyboard. That button disappears
   * when the answer arrives, so results.ts then moves focus to what replaced it.
   */
  refocus: boolean
  /** The id of the current draw (draw.ts). Starting a new draw increments it, which stops the old one. */
  job: number
}

/** Reads localStorage[storageKey]; undefined when storage is blocked or broken. */
const readStored = (storageKey: string) => {
  try {
    return localStorage[storageKey]
  } catch {}
}

/** The search's shared state. init.ts sets most of it when the search starts. */
export const state = {
  view: pickValid(readStored('sv'), view => view in VIEWS, 's'),
  limit: pickValid(
    +readStored('sn'),
    limit => RESULT_LIMITS.includes(limit) && readStored('sn') != null,
    10000,
  ),
  all: '',
  scope: 'l',
  regex: false,
  seq: 0,
  timer: 0,
  res: null,
  sent: '',
  pend: false,
  drawn: 1,
  drawT: 0,
  inT: 0,
  refocus: false,
  job: 0,
} as SearchState

/** What the page hands the search when it loads it (search-launcher/context.ts). */
export let searchContext: SearchContext

/** The search field in the page's hero (#hero-search-input). */
export let heroInput: HTMLInputElement
/** The search field in the top navigation bar (#nav-search-input). */
export let navInput: HTMLInputElement
/** The nav bar's search: its field and the options panel that opens under it (#nav-search). */
export let navSearch: HTMLElement
/** The results card (#search-results), shown in place of the folder listing while there is a search. */
export let resultsCard: HTMLElement
/** The page's <main> element. */
export let mainElement: HTMLElement

/** Each patch's progress, keyed by patch name, as the worker reports it (worker-client.ts). */
export const patchProgress: Record<string, PatchProgress> = {}

/** Keeps what the page hands the search, and finds the elements the search works on. */
export function bindElements(context: SearchContext) {
  searchContext = context
  ;[heroInput, navInput, navSearch, resultsCard, mainElement] = [
    '#hero-search-input',
    '#nav-search-input',
    '#nav-search',
    '#search-results',
    'main',
  ].map($) as [HTMLInputElement, HTMLInputElement, HTMLElement, HTMLElement, HTMLElement]
}

/** Whether the search is limited to the current folder (and the page is inside one). */
export const isFolderScope = () => state.scope === 'l' && !!searchContext.dir

/** Where the search looks, as text: "patch/folder" or just "patch". */
export const scopePath = () =>
  isFolderScope() ? `${state.patch}/${searchContext.dir}` : state.patch

/** The query as typed in the hero field, trimmed. Both fields always hold the same text. */
export const queryText = () => heroInput.value.trim()

/**
 * Identifies a search: the same text, options and place give the same key. "Show all" applies
 * only to the search whose key it stored (state.all).
 */
export const searchKey = () =>
  JSON.stringify([queryText(), state.regex, state.patch, isFolderScope() && searchContext.dir])

/** The search field in use: the nav one once the hero has scrolled away (nav class "has-mini-search"). */
export const activeInput = () =>
  document.activeElement === navInput || $('#nav').classList.contains('has-mini-search')
    ? navInput
    : heroInput
