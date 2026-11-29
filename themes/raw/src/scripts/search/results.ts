// Showing the worker's answer to a query: an error, a "nothing found" message, or the count and
// the results. worker-client.ts calls showAnswer() for the newest query's answer only.
import { escapeHtml } from "../shared/text.ts";
import { drawResults } from "./draw.ts";
import { activeInput, mainElement, resultsCard } from "./page-elements.ts";
import { showEmptyMessage, showResultsHeader } from "./results-head.ts";
import type { SearchAnswer } from "./search-state.ts";
import { isFolderScope, queryText, scopePath, state } from "./search-state.ts";
import { updateStatus } from "./status.ts";

/** Shows the worker's answer, and keeps it in state.answer along with the query it answers. */
export function showAnswer(answer: SearchAnswer) {
  // answer.paths holds the paths, one per line; answer.pathCount is how many there are.
  answer.pathCount ??= answer.paths.length;
  state.answer = { ...answer, query: queryText(), regex: state.regex, patch: state.patch };
  state.isAnswerPending = false;
  mainElement.classList.remove("is-search-pending");

  const totalText = answer.total.toLocaleString();
  const scopeHtml = escapeHtml(scopePath());

  if (answer.error) {
    showResultsHeader(escapeHtml(answer.error), "err");
    showEmptyMessage(escapeHtml(answer.error), "", true);
  } else if (!answer.total) {
    // One message on the card. The header says the same, for screen readers only. In a folder,
    // the message offers to search the whole patch instead.
    showResultsHeader(`No files in ${scopeHtml} match “${escapeHtml(state.answer.query)}”`, "none");
    const wrappableScope = scopeHtml.replace(/\//g, "/<wbr>");
    const searchWholePatchButton =
      '<button type="button" class="secondary-button result-list__search-global">' +
      "Search the whole patch" +
      "</button>";
    showEmptyMessage(
      `Nothing in <b>${wrappableScope}</b> matches <code>${escapeHtml(state.answer.query)}</code>.`,
      isFolderScope() ? searchWholePatchButton : "",
    );
  } else {
    // The result limit kept some matches out: say so, and offer "Show all". For a regex the worker
    // stops counting at the limit (answer.capped), so the total gets a "+" and the button can't
    // name a number.
    const hasMore = answer.capped || answer.total > answer.pathCount;
    let capNote = "";
    if (hasMore) {
      const showAllLabel = `Show all${answer.capped ? "" : ` ${totalText}`}`;
      capNote =
        ` · showing the first ${answer.pathCount.toLocaleString()} ` +
        `<button type="button" class="results-header__show-all">${showAllLabel}</button>`;
    }
    // <wbr> after each "/" lets a long folder path wrap.
    const countText = `${totalText}${answer.capped ? "+" : ""}`;
    const fileWord = answer.total === 1 ? "file" : "files";
    showResultsHeader(
      `<b>${countText}</b> ${fileWord} in <b>${scopeHtml.replace(/\//g, "/<wbr>")}</b>${capNote}`,
    );
    drawResults();
  }
  updateStatus();

  // The button that was pressed ("Search the whole patch" or "Show all") went away with the old
  // header or card. Rather than letting focus drop to the page, move it on to what the button
  // asked for: the same button if it is back, the first result, or the search field. Scrolling
  // is left alone, and so is focus if it is still somewhere (the user may have typed meanwhile).
  if (state.refocusOnAnswer) {
    state.refocusOnAnswer = false;
    const focused = document.activeElement;
    if (!focused || focused === document.body || !focused.isConnected) {
      const refocusTarget =
        resultsCard.querySelector<HTMLElement>(
          ".results-header .results-header__show-all," +
            ".result-list .result-list__search-global," +
            ".result-list .result-list__row",
        ) || activeInput();
      refocusTarget.focus({ preventScroll: true });
    }
  }
}
