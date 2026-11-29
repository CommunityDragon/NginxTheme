// Clearing the search, and showing its progress.
//
// clearSearch() puts the folder listing back in place of the results. updateStatus() keeps the thin
// progress bar along both search fields (.search-progress), the text beside it (.search-status) and
// the results' aria-busy in step with what the search is doing. Other modules call updateStatus()
// whenever the download, the pending query or the drawing moves on.
import { $, $$ } from "../shared/dom.ts";
import { resetObservers } from "./observe.ts";
import { heroInput, mainElement, navInput, resultsCard } from "./page-elements.ts";
import type { PatchProgress } from "./search-state.ts";
import { patchProgress, queryText, state } from "./search-state.ts";

/**
 * Ends the search: forgets the query and its results, drops any answer still on its way, and
 * shows the folder listing again.
 *
 * @param clearFields also empty both search fields. worker-client.ts passes false when the
 *   field has been emptied or holds only spaces, so what was typed stays.
 */
export function clearSearch(clearFields = true) {
  // Cancel the query waiting to be sent, and make the one already sent (if any) stale.
  clearTimeout(state.debounceTimer);
  state.queryId++;
  state.lastRequestKey = "";
  state.isAnswerPending = false;
  state.drawnFraction = 1;
  mainElement.classList.remove("is-search-pending");

  if (clearFields) heroInput.value = navInput.value = "";

  // Results were showing: play the folder card's entrance animation (main.is-returning) as it returns.
  if (mainElement.classList.contains("is-showing-results")) {
    mainElement.classList.add("is-returning");
    setTimeout(() => mainElement.classList.remove("is-returning"), 250);
  }

  // Stop the results card's slide-in, if it is still running.
  clearTimeout(state.slideInTimer);
  state.slideInTimer = 0;
  resultsCard.classList.remove("is-entering");

  // The hero field's clear button (#hero-search-clear) only shows while there is text to clear.
  $("#hero-search-clear").hidden = !heroInput.value;

  // Forget the results, stop a draw in progress, and empty the results card.
  state.answer = null;
  state.showAllKey = "";
  state.drawId++;
  resetObservers();
  resultsCard.hidden = true;
  resultsCard.innerHTML = "";
  mainElement.classList.remove("is-showing-results");
  document.documentElement.classList.remove("is-search-active");

  // Coming back to this page (from a result) should not bring the search back.
  history.replaceState({ ...history.state, q: "" }, "");
  updateStatus();
}

/**
 * Shows where the search stands, without taking the page over:
 * - the bar along both search fields: the download of the patch's file list, then a sweeping
 *   animation while it is indexed or a query is out, then how much of the results is drawn;
 * - the download in words beside it ("12 / 40 MB"), or "Indexing…";
 * - aria-busy on the results while any of that is going on.
 *
 * A failed download is not shown here: the worker reports it as the answer to the query, which
 * results.ts shows.
 */
export function updateStatus() {
  const progress: PatchProgress | { phase?: never } = patchProgress[state.patch] || {};
  const toMegabytes = (bytes: number) => (bytes / 1e6).toFixed(0);

  const isDownloading = progress.phase === "download";
  // Indexing, or waiting for an answer: the bar sweeps, since there is no amount to show.
  const isSweeping =
    !isDownloading && (progress.phase === "build" || (state.isAnswerPending && !!queryText()));
  const isBusy = isDownloading || isSweeping || state.drawnFraction < 1;

  // How full the bar is, from 0 to 1. A download of unknown size shows a sliver (0.04).
  let fraction: number;
  if (isDownloading) {
    fraction = progress.totalBytes
      ? Math.max(0.04, progress.receivedBytes / progress.totalBytes)
      : 0.04;
  } else if (isSweeping) {
    fraction = 1;
  } else {
    fraction = state.drawnFraction;
  }

  // What the bar shows: the download, a sweep, or the drawing of the results.
  let mode = "";
  if (isDownloading) mode = "download";
  else if (isSweeping) mode = "sweep";
  else if (isBusy) mode = "draw";

  for (const bar of $$(".search-progress")) {
    if (isBusy && bar.dataset.mode !== mode) {
      // A new kind of progress starts where it is, rather than sliding over from the last one:
      // jump there with the transition off, force a layout (offsetWidth) so the jump is applied,
      // then turn the transition back on.
      bar.style.transition = "none";
      bar.style.transform = `scaleX(${fraction})`;
      void bar.offsetWidth;
      bar.style.transition = "";
    } else if (isBusy) bar.style.transform = `scaleX(${fraction})`;

    bar.dataset.mode = mode;
    bar.classList.toggle("is-busy", isBusy);
    bar.classList.toggle("is-sweeping", isSweeping);
  }

  let statusText = "";
  if (isDownloading) {
    const totalPart = progress.totalBytes ? ` / ${toMegabytes(progress.totalBytes)}` : "";
    statusText = `${toMegabytes(progress.receivedBytes)}${totalPart} MB`;
  } else if (progress.phase === "build") {
    statusText = "Indexing…";
  }
  for (const label of $$(".search-status")) {
    label.textContent = statusText;
    label.title = isDownloading ? `Downloading the ${state.patch} file list, once per patch` : "";
  }

  resultsCard.setAttribute("aria-busy", isBusy);
}
