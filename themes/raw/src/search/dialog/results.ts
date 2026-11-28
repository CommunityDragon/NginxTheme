// Showing the worker's answer to a query: an error, a "nothing found" message, or the count and
// the results. worker-client.ts calls showAnswer() for the newest query's answer only.
import { escapeHtml } from '../../lib/html.ts'
import { isFolderScope, queryText, scopePath, state } from './state.ts'
import { activeInput, mainElement, resultsCard } from './elements.ts'
import type { SearchAnswer } from './state.ts'
import { updateStatus } from './status.ts'
import { showEmptyMessage, showResultsHeader } from './results-head.ts'
import { drawResults } from './draw.ts'

/** Shows the worker's answer, and keeps it in state.answer along with the query it answers. */
export function showAnswer(answer: SearchAnswer) {
  // answer.paths holds the paths, one per line; answer.pathCount is how many there are.
  answer.pathCount ??= answer.paths.length
  state.answer = { ...answer, query: queryText(), regex: state.regex, patch: state.patch }
  state.isAnswerPending = false
  mainElement.classList.remove('is-search-pending')

  const totalText = answer.total.toLocaleString()
  const scopeHtml = escapeHtml(scopePath())

  if (answer.error) {
    showResultsHeader(escapeHtml(answer.error), 'err')
    showEmptyMessage(escapeHtml(answer.error), '', true)
  } else if (!answer.total) {
    // One message on the card. The header says the same, for screen readers only. In a folder,
    // the message offers to search the whole patch instead.
    showResultsHeader(`No files in ${scopeHtml} match “${escapeHtml(state.answer.query)}”`, 'none')
    showEmptyMessage(
      `Nothing in <b>${scopeHtml.replace(/\//g, '/<wbr>')}</b> matches <code>${escapeHtml(state.answer.query)}</code>.`,
      isFolderScope()
        ? '<button type="button" class="secondary-button results-search-global">Search the whole patch</button>'
        : '',
    )
  } else {
    // The result limit kept some matches out: say so, and offer "Show all". For a regex the worker
    // stops counting at the limit (answer.capped), so the total gets a "+" and the button can't
    // name a number.
    const hasMore = answer.capped || answer.total > answer.pathCount
    const capNote = hasMore
      ? ` · showing the first ${answer.pathCount.toLocaleString()} <button type="button" class="results-show-all">Show all${answer.capped ? '' : ` ${totalText}`}</button>`
      : ''
    // <wbr> after each "/" lets a long folder path wrap.
    showResultsHeader(
      `<b>${totalText}${answer.capped ? '+' : ''}</b> file${answer.total === 1 ? '' : 's'} in <b>${scopeHtml.replace(/\//g, '/<wbr>')}</b>${capNote}`,
    )
    drawResults()
  }
  updateStatus()

  // The button that was pressed ("Search the whole patch" or "Show all") went away with the old
  // header or card. Rather than letting focus drop to the page, move it on to what the button
  // asked for: the same button if it is back, the first result, or the search field. Scrolling
  // is left alone, and so is focus if it is still somewhere (the user may have typed meanwhile).
  if (state.refocusOnAnswer) {
    state.refocusOnAnswer = false
    const focused = document.activeElement
    if (!focused || focused === document.body || !focused.isConnected)
      (
        resultsCard.querySelector<HTMLElement>(
          '.results-header .results-show-all,.result-list .results-search-global,.result-list .result-row',
        ) || activeInput()
      ).focus({
        preventScroll: true,
      })
  }
}
