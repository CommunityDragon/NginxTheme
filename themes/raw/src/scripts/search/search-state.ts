// The search dialog's shared state.
//
// Everything that more than one search module changes lives in the `state` object, so a change
// always reads the same way (`state.patch = …`) whichever module makes it. Things that are set
// once and only read afterwards are plain module bindings instead: the page elements and the
// search context in page-elements.ts, the observers in observe.ts.

import type { FromWorker } from "../worker/protocol.ts";
import { heroInput, searchContext } from "./page-elements.ts";

/** The Display menu's path views and their labels, keyed by the name stored in localStorage.sv. */
export const PATH_VIEWS = {
  name: "Name and folder",
  full: "Full path",
  grouped: "Grouped by folder",
};

/** A path view: a key of PATH_VIEWS. */
export type PathView = keyof typeof PATH_VIEWS;

/** The Display menu's result limits (how many results are drawn), stored in localStorage.sn. */
export const RESULT_LIMITS = [1000, 10000, 50000];

/**
 * Returns `value` if it passes `isValid`, otherwise `fallback`. Used to check a choice read back
 * from localStorage against the choices above.
 */
const pickValid = <Value>(value: Value, isValid: (value: Value) => boolean, fallback: Value) =>
  isValid(value) ? value : fallback;

/** The worker's answer to a query (see worker/protocol.ts). */
export type SearchAnswer = Extract<FromWorker, { type: "result" }>;

/**
 * How far along a patch's file list is, as the worker reports it. First the download
 * (receivedBytes so far, out of totalBytes, which is 0 when the server doesn't say), then the
 * index: being built, ready, or failed (with the reason in `error`).
 */
export type PatchProgress =
  | { phase: "download"; receivedBytes: number; totalBytes: number }
  | { phase: "build" | "ready" | "error"; error?: string };

/**
 * An element of the result list (a block set, a block, a row or a folder heading), with two flags
 * that observe.ts sets on it:
 * - isOnScreen: this block set or block is on screen, so its children are being watched;
 * - isDressed: this row or folder heading already has its icon and match highlights.
 */
export type ResultPart = HTMLElement & { isOnScreen?: boolean; isDressed?: boolean };

/** Where the search looks: this folder and its subfolders, or the whole patch. */
export type SearchScope = "folder" | "patch";

/** An IntersectionObserver entry for one of the result list's parts. */
export type ResultPartEntry = IntersectionObserverEntry & { target: ResultPart };

/** The search's shared state. */
interface SearchState {
  /** The Display menu's path view. Remembered in localStorage.sv. */
  pathView: PathView;
  /** The Display menu's result limit, one of RESULT_LIMITS. Remembered in localStorage.sn. */
  resultLimit: number;
  /**
   * The search key (searchKey()) that "Show all" was pressed for. That search is sent without a
   * limit. init.ts sets it; clearing the search (status.ts) resets it.
   */
  showAllKey: string;
  /**
   * The patch being searched. Taken from the page (init.ts), changed by the patch pills
   * (controls.ts).
   */
  patch: string;
  /** Where the search looks. Changed by the scope pills and Alt+L (controls.ts). */
  scope: SearchScope;
  /** Whether the query is a regular expression. */
  regex: boolean;
  /**
   * The id of the newest query sent to the worker (worker-client.ts). Only the answer with this id
   * is shown. Clearing the search (status.ts) increments it, so an answer still on its way is
   * dropped.
   */
  queryId: number;
  /** The debounce timer for the next query (worker-client.ts). */
  debounceTimer: number;
  /** The answer shown now, with the query text, regex flag and patch it answers (results.ts). */
  answer: (SearchAnswer & { query: string; regex: boolean; patch: string }) | null;
  /**
   * The request key of the newest query sent (worker-client.ts). Asking for the same thing again,
   * such as Enter after typing or an added trailing space, sends nothing.
   */
  lastRequestKey: string;
  /** "Pending": a query has been sent and its answer hasn't arrived yet. */
  isAnswerPending: boolean;
  /**
   * The fraction of the results drawn so far, from 0 to 1. The progress bar shows it while drawing.
   */
  drawnFraction: number;
  /** When the current results started drawing, as a performance.now() time (draw.ts). */
  drawStartTime: number;
  /** The timer that ends the results card's slide-in animation (results-head.ts). */
  slideInTimer: number;
  /**
   * "Search the whole patch" or "Show all" was pressed with the keyboard. That button disappears
   * when the answer arrives, so results.ts then moves focus to what replaced it.
   */
  refocusOnAnswer: boolean;
  /**
   * The id of the current draw (draw.ts). Starting a new draw increments it, which stops the old
   * one.
   */
  drawId: number;
}

/** Reads localStorage[storageKey]; undefined when storage is blocked or broken. */
const readStored = (storageKey: string) => {
  try {
    return localStorage[storageKey];
  } catch {}
};

/** The path views earlier builds stored in localStorage.sv as one letter, by their name now. */
const OLD_PATH_VIEW_CODES: Record<string, PathView> = { s: "name", f: "full", g: "grouped" };

/** The search's shared state. init.ts sets most of it when the search starts. */
export const state = {
  pathView: pickValid(
    OLD_PATH_VIEW_CODES[readStored("sv")] ?? readStored("sv"),
    (view) => view in PATH_VIEWS,
    "name",
  ),
  resultLimit: pickValid(
    +readStored("sn"),
    (limit) => RESULT_LIMITS.includes(limit) && readStored("sn") != null,
    10000,
  ),
  showAllKey: "",
  scope: "folder",
  regex: false,
  queryId: 0,
  debounceTimer: 0,
  answer: null,
  lastRequestKey: "",
  isAnswerPending: false,
  drawnFraction: 1,
  drawStartTime: 0,
  slideInTimer: 0,
  refocusOnAnswer: false,
  drawId: 0,
} as SearchState;

/** Each patch's progress, keyed by patch name, as the worker reports it (worker-client.ts). */
export const patchProgress: Record<string, PatchProgress> = {};

/** Whether the search is limited to the current folder (and the page is inside one). */
export const isFolderScope = () => state.scope === "folder" && !!searchContext.dir;

/** Where the search looks, as text: "patch/folder" or just "patch". */
export const scopePath = () =>
  isFolderScope() ? `${state.patch}/${searchContext.dir}` : state.patch;

/** The query as typed in the hero field, trimmed. Both fields always hold the same text. */
export const queryText = () => heroInput.value.trim();

/**
 * Identifies a search: the same text, options and place give the same key. "Show all" applies
 * only to the search whose key it stored (state.showAllKey).
 */
export const searchKey = () =>
  JSON.stringify([queryText(), state.regex, state.patch, isFolderScope() && searchContext.dir]);
