// The search's progress: the thin bar along both search fields (.search-progress), the text beside
// it (.search-status), and the results' aria-busy.
//
// The bar shows three things, which this file keeps: the download and indexing of each patch's
// file list, whether a query is waiting for its answer, and how much of the results is drawn. The
// other modules report them (showPatchProgress(), setAnswerPending(), showDrawProgress()), and
// updateStatus() redraws the bar from them.
import { $$ } from "../shared/dom.ts";
import { t } from "../shared/edition.ts";
import { mainElement, queryText, resultsCard } from "./page-elements.ts";
import { currentPatch } from "./search-options.ts";

/**
 * How far along a patch's file list is, as the worker reports it. First the download
 * (receivedBytes so far, out of totalBytes, which is 0 when the server doesn't say), then the
 * index: being built, ready, or failed (with the reason in `error`).
 */
export type PatchProgress =
  | { phase: "download"; receivedBytes: number; totalBytes: number }
  | { phase: "build" | "ready" | "error"; error?: string };

/** Each patch's progress, by patch name. The bar shows the current patch's. */
const BYTES_PER_MEGABYTE = 1000 * 1000;
const patchProgress: Record<string, PatchProgress> = {};

/** A query has been sent and its answer hasn't arrived yet. */
let isAnswerPending = false;

/** How much of the results is drawn, from 0 to 1. */
let drawnFraction = 1;

/** Keeps a patch's progress, and shows it if that is the patch being searched. */
export function showPatchProgress(patchName: string, progress: PatchProgress) {
  patchProgress[patchName] = progress;
  if (patchName === currentPatch()) {
    updateStatus();
  }
}

/**
 * Keeps whether a query is waiting for its answer. While one is, CSS (main.is-search-pending)
 * dims the folder listing, or the results already shown, if the answer takes more than a moment.
 * The bar follows on the next updateStatus().
 */
export function setAnswerPending(isPending: boolean) {
  isAnswerPending = isPending;
  mainElement().classList.toggle("is-search-pending", isPending);
}

/**
 * Keeps how much of the results is drawn, from 0 to 1, and shows it. The bar only changes while
 * drawing, and once when it ends.
 */
export function showDrawProgress(fraction: number) {
  const wasDrawing = drawnFraction < 1;
  drawnFraction = fraction;
  if (fraction < 1 || wasDrawing) {
    updateStatus();
  }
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
  const progress: PatchProgress | { phase?: never } = patchProgress[currentPatch()] || {};
  const toMegabytes = (bytes: number) => (bytes / BYTES_PER_MEGABYTE).toFixed(0);

  const isDownloading = progress.phase === "download";
  // Indexing, or waiting for an answer: the bar sweeps, since there is no amount to show.
  const isSweeping =
    !isDownloading && (progress.phase === "build" || (isAnswerPending && queryText() !== ""));
  const isBusy = isDownloading || isSweeping || drawnFraction < 1;

  // How full the bar is, from 0 to 1. A download of unknown size shows a sliver (0.04).
  let fraction: number;
  if (isDownloading) {
    fraction = progress.totalBytes
      ? Math.max(0.04, progress.receivedBytes / progress.totalBytes)
      : 0.04;
  } else if (isSweeping) {
    fraction = 1;
  } else {
    fraction = drawnFraction;
  }

  // What the bar shows: the download, a sweep, or the drawing of the results.
  let mode = "";
  if (isDownloading) {
    mode = "download";
  } else if (isSweeping) {
    mode = "sweep";
  } else if (isBusy) {
    mode = "draw";
  }

  for (const bar of $$(".search-progress")) {
    if (isBusy && bar.dataset.mode !== mode) {
      // A new kind of progress starts where it is, rather than sliding over from the last one:
      // jump there with the transition off, force a layout (offsetWidth) so the jump is applied,
      // then turn the transition back on.
      bar.style.transition = "none";
      bar.style.transform = `scaleX(${fraction})`;
      void bar.offsetWidth;
      bar.style.transition = "";
    } else if (isBusy) {
      bar.style.transform = `scaleX(${fraction})`;
    }

    bar.dataset.mode = mode;
    bar.classList.toggle("is-busy", isBusy);
    bar.classList.toggle("is-sweeping", isSweeping);
  }

  let statusText = "";
  if (isDownloading) {
    const totalPart = progress.totalBytes ? ` / ${toMegabytes(progress.totalBytes)}` : "";
    statusText = `${toMegabytes(progress.receivedBytes)}${totalPart} MB`;
  } else if (progress.phase === "build") {
    statusText = t("Indexing…");
  }
  for (const label of $$(".search-status")) {
    label.textContent = statusText;
    label.title = isDownloading
      ? t("Downloading the {0} file list, once per patch", currentPatch())
      : "";
  }

  resultsCard().setAttribute("aria-busy", isBusy);
}
