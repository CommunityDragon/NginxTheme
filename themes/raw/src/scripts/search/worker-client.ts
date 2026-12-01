// Starting and ending a search, and talking to the search worker (worker/worker.ts).
//
// scheduleSearch() sends the query in the fields to the worker, and clearSearch() ends the
// search. The worker starts on first use. It downloads a patch's file list, builds an index of it,
// and answers queries. Its progress reports go to the progress bar (status.ts). Of its answers,
// only the one to the newest query is shown; answers to older queries are dropped. The messages
// are typed in worker/protocol.ts.
import { $ } from "../shared/dom.ts";
import type { FromWorker, ToWorker } from "../worker/protocol.ts";
import SearchWorker from "../worker/worker.ts?worker";
import { currentResultLimit } from "./display-settings.ts";
import { stopDrawing } from "./draw.ts";
import { heroInput, navInput, queryText, searchContext } from "./page-elements.ts";
import { forgetAnswer, showAnswer } from "./results.ts";
import { hideResultsCard } from "./results-head.ts";
import { currentPatch, currentScope, isFolderScope, isRegexOn } from "./search-options.ts";
import { setAnswerPending, showPatchProgress, updateStatus } from "./status.ts";

let worker: Worker;

/** The id of the newest query sent. Only the answer with this id is shown. */
let queryId = 0;

/** The timer that sends the next query once typing pauses. */
let debounceTimer = 0;

/**
 * What the newest query asked for (requestKey() in scheduleSearch()). Asking for the same thing
 * again, such as Enter after typing or an added trailing space, sends nothing.
 */
let lastRequestKey = "";

/** The search (searchKey()) that "Show all" was pressed for. It is sent without a limit. */
let showAllKey = "";

/**
 * Starts the worker if needed, and has it load the current patch's file list ahead of the first
 * query. Loading a patch that is already loaded or loading costs nothing.
 */
export function preloadPatch() {
  worker ||= startWorker();
  worker.postMessage({ type: "load", patch: currentPatch() } satisfies ToWorker);
}

/** Creates the worker and handles its messages. */
function startWorker() {
  const newWorker = new SearchWorker();
  newWorker.onmessage = ({ data: message }: MessageEvent<FromWorker>) => {
    // An answer: show it only if it answers the newest query.
    if (message.type === "result") {
      if (message.id !== queryId) {
        return;
      }
      setAnswerPending(false);
      showAnswer(message);
      return;
    }

    // Progress of a patch's file list: the download ('progress'), then the index ('status').
    showPatchProgress(
      message.patch,
      message.type === "progress"
        ? {
            phase: "download",
            receivedBytes: message.receivedBytes,
            totalBytes: message.totalBytes,
          }
        : { phase: message.status, error: message.error },
    );
  };
  return newWorker;
}

/**
 * Searches for what is in the field, after a short pause so typing doesn't send a query per key.
 * An empty field clears the search instead.
 *
 * @param delayMs how long to wait first: longer for regexes, which are slower to run; 0 to search
 *   at once (Enter, or a changed option)
 */
export function scheduleSearch(delayMs = isRegexOn() ? 300 : 120) {
  clearTimeout(debounceTimer);
  $("#hero-search-clear").hidden = heroInput().value === "";

  // Keep the search in the history entry, so coming back to this page restores it (init.ts).
  history.replaceState(
    { ...history.state, q: queryText(), p: currentPatch(), s: currentScope(), rx: isRegexOn() },
    "",
  );
  if (!queryText()) {
    return void clearSearch(false);
  }
  preloadPatch();

  /** Identifies the request: the search, plus how many results it asks for. */
  const requestKey = () => JSON.stringify([searchKey(), limitForThisSearch()]);

  // The same request again (Enter after typing, or an added trailing space): keep what is shown.
  if (requestKey() === lastRequestKey) {
    return;
  }

  debounceTimer = setTimeout(() => {
    queryId++;
    lastRequestKey = requestKey();
    worker.postMessage({
      type: "query",
      id: queryId,
      patch: currentPatch(),
      query: queryText(),
      scope: isFolderScope() ? `/${searchContext().dir}` : "",
      regex: isRegexOn(),
      limit: limitForThisSearch() || Infinity,
    } satisfies ToWorker);

    // The folder listing, or the results already shown, stays in place while the answer is on
    // its way.
    setAnswerPending(true);
    updateStatus();
  }, delayMs);
}

/**
 * "Show all": searches again for every result. This holds for this search only; once the text or
 * an option changes, the Display menu's limit applies again.
 */
export function showAllResults() {
  showAllKey = searchKey();
  scheduleSearch(0);
}

/**
 * Ends the search: forgets the query and its results, drops any answer still on its way, and
 * shows the folder listing again.
 *
 * @param clearFields also empty both search fields. scheduleSearch() passes false when the field
 *   has been emptied or holds only spaces, so what was typed stays.
 */
export function clearSearch(clearFields = true) {
  // Cancel the query waiting to be sent, and make the one already sent (if any) stale.
  clearTimeout(debounceTimer);
  queryId++;
  lastRequestKey = "";
  showAllKey = "";
  setAnswerPending(false);

  if (clearFields) {
    navInput().value = "";
    heroInput().value = "";
  }
  // The hero field's clear button (#hero-search-clear) only shows while there is text to clear.
  $("#hero-search-clear").hidden = heroInput().value === "";

  forgetAnswer();
  stopDrawing();
  hideResultsCard();

  // Coming back to this page (from a result) should not bring the search back.
  history.replaceState({ ...history.state, q: "" }, "");
  updateStatus();
}

/** Identifies a search: the same text, options and place give the same key. */
function searchKey() {
  return JSON.stringify([
    queryText(),
    isRegexOn(),
    currentPatch(),
    isFolderScope() && searchContext().dir,
  ]);
}

/** How many results to ask for: the Display menu's limit, or 0 (all) after "Show all". */
function limitForThisSearch() {
  return showAllKey === searchKey() ? 0 : currentResultLimit();
}
