// Talking to the search worker (search/worker/worker.ts).
//
// The worker starts on first use. It downloads a patch's file list, builds an index of it, and
// answers queries. Progress reports go into patchProgress and the status bar. Of the answers, only
// the one to the newest query is shown; answers to older queries are dropped. The messages are
// typed in search/worker/protocol.ts.
import { $ } from '../../lib/dom.ts'
import { isFolderScope, patchProgress, queryText, searchKey, state } from './state.ts'
import { heroInput, mainElement, searchContext } from './elements.ts'
import { clearSearch, updateStatus } from './status.ts'
import { showAnswer } from './results.ts'
import type { FromWorker, ToWorker } from '../worker/protocol.ts'
import SearchWorker from '../worker/worker.ts?worker'

let worker: Worker

/**
 * Starts the worker if needed, and has it load the current patch's file list ahead of the first
 * query. Loading a patch that is already loaded or loading costs nothing.
 */
export function preloadPatch() {
  worker ||= startWorker()
  worker.postMessage({ t: 'load', patch: state.patch } satisfies ToWorker)
}

/** Creates the worker and handles its messages. */
function startWorker() {
  const newWorker = new SearchWorker()
  newWorker.onmessage = ({ data: message }: MessageEvent<FromWorker>) => {
    // An answer: show it only if it answers the newest query.
    if (message.t === 'r') {
      if (message.id === state.seq) showAnswer(message)
      return
    }

    // Progress of a patch's file list: the download ('prog'), then the index ('state').
    patchProgress[message.patch] =
      message.t === 'prog'
        ? { phase: 'dl', got: message.got, total: message.total }
        : { phase: message.state, msg: message.msg }
    if (message.patch === state.patch) updateStatus()
  }
  return newWorker
}

/**
 * Searches for what is in the field, after a short pause so typing doesn't send a query per key.
 * An empty field clears the search instead.
 *
 * @param delayMs how long to wait first: longer for regexes, which are slower to run; 0 to search
 *   at once (Enter, or a changed option)
 */
export function scheduleSearch(delayMs = state.regex ? 300 : 120) {
  clearTimeout(state.timer)
  $('#hero-search-clear').hidden = !heroInput.value

  // Keep the search in the history entry, so coming back to this page restores it (init.ts).
  history.replaceState(
    { ...history.state, q: queryText(), p: state.patch, s: state.scope, rx: state.regex },
    '',
  )
  if (!queryText()) return void clearSearch(false)
  preloadPatch()

  /** Identifies the request: the search, plus how many results it asks for. */
  const requestKey = () => {
    const currentKey = searchKey()
    // 0 means every result: "Show all" was pressed for this search.
    const resultLimit = state.all === currentKey ? 0 : state.limit
    return JSON.stringify([currentKey, resultLimit])
  }

  // The same request again (Enter after typing, or an added trailing space): keep what is shown.
  if (requestKey() === state.sent) return

  state.timer = setTimeout(() => {
    state.seq++
    state.sent = requestKey()
    const resultLimit = state.all === searchKey() ? 0 : state.limit
    worker.postMessage({
      t: 'q',
      id: state.seq,
      patch: state.patch,
      q: queryText(),
      scope: isFolderScope() ? `/${searchContext.dir}` : '',
      regex: state.regex,
      limit: resultLimit || Infinity,
    } satisfies ToWorker)
    state.pend = true

    // The folder listing, or the results already shown, stays in place. CSS (main.is-search-pending) dims it
    // if the answer takes more than a moment.
    mainElement.classList.add('is-search-pending')
    updateStatus()
  }, delayMs)
}
