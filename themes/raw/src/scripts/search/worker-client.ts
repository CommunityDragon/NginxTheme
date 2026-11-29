// Talking to the search worker (worker/worker.ts).
//
// The worker starts on first use. It downloads a patch's file list, builds an index of it, and
// answers queries. Progress reports go into patchProgress and the status bar. Of the answers, only
// the one to the newest query is shown; answers to older queries are dropped. The messages are
// typed in worker/protocol.ts.
import { $ } from "../shared/dom.ts";
import type { FromWorker, ToWorker } from "../worker/protocol.ts";
import SearchWorker from "../worker/worker.ts?worker";
import { heroInput, mainElement, searchContext } from "./page-elements.ts";
import { showAnswer } from "./results.ts";
import { isFolderScope, patchProgress, queryText, searchKey, state } from "./search-state.ts";
import { clearSearch, updateStatus } from "./status.ts";

let worker: Worker;

/**
 * Starts the worker if needed, and has it load the current patch's file list ahead of the first
 * query. Loading a patch that is already loaded or loading costs nothing.
 */
export function preloadPatch() {
  worker ||= startWorker();
  worker.postMessage({ type: "load", patch: state.patch } satisfies ToWorker);
}

/** Creates the worker and handles its messages. */
function startWorker() {
  const newWorker = new SearchWorker();
  newWorker.onmessage = ({ data: message }: MessageEvent<FromWorker>) => {
    // An answer: show it only if it answers the newest query.
    if (message.type === "result") {
      if (message.id === state.queryId) showAnswer(message);
      return;
    }

    // Progress of a patch's file list: the download ('progress'), then the index ('status').
    patchProgress[message.patch] =
      message.type === "progress"
        ? {
            phase: "download",
            receivedBytes: message.receivedBytes,
            totalBytes: message.totalBytes,
          }
        : { phase: message.status, error: message.error };
    if (message.patch === state.patch) updateStatus();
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
export function scheduleSearch(delayMs = state.regex ? 300 : 120) {
  clearTimeout(state.debounceTimer);
  $("#hero-search-clear").hidden = !heroInput.value;

  // Keep the search in the history entry, so coming back to this page restores it (init.ts).
  history.replaceState(
    { ...history.state, q: queryText(), p: state.patch, s: state.scope, rx: state.regex },
    "",
  );
  if (!queryText()) return void clearSearch(false);
  preloadPatch();

  /** Identifies the request: the search, plus how many results it asks for. */
  const requestKey = () => {
    const currentKey = searchKey();
    // 0 means every result: "Show all" was pressed for this search.
    const resultLimit = state.showAllKey === currentKey ? 0 : state.resultLimit;
    return JSON.stringify([currentKey, resultLimit]);
  };

  // The same request again (Enter after typing, or an added trailing space): keep what is shown.
  if (requestKey() === state.lastRequestKey) return;

  state.debounceTimer = setTimeout(() => {
    state.queryId++;
    state.lastRequestKey = requestKey();
    const resultLimit = state.showAllKey === searchKey() ? 0 : state.resultLimit;
    worker.postMessage({
      type: "query",
      id: state.queryId,
      patch: state.patch,
      query: queryText(),
      scope: isFolderScope() ? `/${searchContext.dir}` : "",
      regex: state.regex,
      limit: resultLimit || Infinity,
    } satisfies ToWorker);
    state.isAnswerPending = true;

    // The folder listing, or the results already shown, stays in place. CSS
    // (main.is-search-pending) dims it if the answer takes more than a moment.
    mainElement.classList.add("is-search-pending");
    updateStatus();
  }, delayMs);
}
