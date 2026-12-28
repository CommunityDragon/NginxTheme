// Showing the worker's answer to a query: an error, a "nothing found" message, or the count and
// the results. worker-client.ts calls showAnswer() for the newest query's answer only.
import { t } from "../shared/edition.ts";
import { escapeHtml } from "../shared/text.ts";
import type { FromWorker } from "../worker/protocol.ts";
import { drawResults } from "./draw.ts";
import { activeInput, queryText, resultsCard } from "./page-elements.ts";
import { showEmptyMessage, showResultsHeader } from "./results-head.ts";
import { currentPatch, isFolderScope, isRegexOn, scopePath } from "./search-options.ts";
import { updateStatus } from "./status.ts";

/** The worker's answer to a query (see worker/protocol.ts). */
type SearchAnswer = Extract<FromWorker, { type: "result" }>;

/**
 * An answer being shown, with the query text, regex flag and patch it answers (the fields and
 * options may change while it is shown).
 */
export type ShownAnswer = SearchAnswer & { query: string; regex: boolean; patch: string };

/** The answer shown now. null while no results are shown. */
let shownAnswer: ShownAnswer | null = null;

/**
 * "Search the whole patch" or "Show all" was pressed with the keyboard. That button disappears
 * when the answer arrives, so showAnswer() then moves focus to what replaced it.
 */
let refocusOnAnswer = false;

/** Draws the answer shown now again, if there is one: the path view changed. */
export function redrawShownAnswer() {
  if (shownAnswer) {
    drawResults(shownAnswer);
  }
}

/** Shows the worker's answer, and keeps it in shownAnswer along with the query it answers. */
export function showAnswer(answer: SearchAnswer) {
  // answer.paths holds the paths, one per line; answer.pathCount is how many there are.
  answer.pathCount ??= answer.paths.length;
  const query = queryText();
  const shown: ShownAnswer = { ...answer, query, regex: isRegexOn(), patch: currentPatch() };
  shownAnswer = shown;

  const totalText = answer.total.toLocaleString();
  const scopeHtml = escapeHtml(scopePath());

  if (answer.error) {
    showResultsHeader(escapeHtml(answer.error), "err");
    showEmptyMessage(escapeHtml(answer.error), "", true);
  } else if (!answer.total) {
    // One message on the card. The header says the same, for screen readers only. In a folder,
    // the message offers to search the whole patch instead.
    showResultsHeader(t("No files in {0} match “{1}”", scopeHtml, escapeHtml(query)), "none");
    const wrappableScope = scopeHtml.replace(/\//g, "/<wbr>");
    const searchWholePatchButton =
      '<button type="button" class="secondary-button result-list__search-global">' +
      t("Search the whole patch") +
      "</button>";
    showEmptyMessage(
      t(
        "Nothing in {0} matches {1}.",
        `<b>${wrappableScope}</b>`,
        `<code>${escapeHtml(query)}</code>`,
      ),
      isFolderScope() ? searchWholePatchButton : "",
    );
  } else {
    // The result limit kept some matches out: say so, and offer "Show all". For a regex the worker
    // stops counting at the limit (answer.capped), so the total gets a "+" and the button can't
    // name a number.
    const hasMore = answer.capped || answer.total > answer.pathCount;
    let capNote = "";
    if (hasMore) {
      const showAllLabel = answer.capped ? t("Show all") : t("Show all {0}", totalText);
      capNote =
        ` · ${t("showing the first {0}", answer.pathCount.toLocaleString())} ` +
        `<button type="button" class="results-header__show-all">${showAllLabel}</button>`;
    }
    // <wbr> after each "/" lets a long folder path wrap.
    const countText = `${totalText}${answer.capped ? "+" : ""}`;
    const summary = t(
      answer.total === 1 ? "{0} file in {1}" : "{0} files in {1}",
      `<b>${countText}</b>`,
      `<b>${scopeHtml.replace(/\//g, "/<wbr>")}</b>`,
    );
    showResultsHeader(summary + capNote);
    drawResults(shown);
  }
  updateStatus();

  // The button that was pressed ("Search the whole patch" or "Show all") went away with the old
  // header or card. Rather than letting focus drop to the page, move it on to what the button
  // asked for: the same button if it is back, the first result, or the search field. Scrolling
  // is left alone, and so is focus if it is still somewhere (the user may have typed meanwhile).
  if (refocusOnAnswer) {
    refocusOnAnswer = false;
    const focused = document.activeElement;
    if (!focused || focused === document.body || !focused.isConnected) {
      const refocusTarget =
        resultsCard().querySelector<HTMLElement>(
          ".results-header .results-header__show-all," +
            ".result-list .result-list__search-global," +
            ".result-list .result-list__row",
        ) || activeInput();
      refocusTarget.focus({ preventScroll: true });
    }
  }
}

/** Forgets the shown answer, when the search is cleared. */
export function forgetAnswer() {
  shownAnswer = null;
}

/**
 * Whether the next answer should move focus on. init.ts sets it when "Search the whole patch" or
 * "Show all" is pressed: true from the keyboard, false from a click.
 */
export function refocusOnNextAnswer(enabled: boolean) {
  refocusOnAnswer = enabled;
}
