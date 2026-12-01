// Drawing the results into the page.
//
// Every result goes into the page, so the browser's find in page (Ctrl/Cmd+F) sees all of them.
// Rows go in as plain text links; observe.ts adds icons and highlights to the rows on screen.
//
// The list is built like this:
//   .result-list                the result list
//     .result-list__block-set   a block set: BLOCKS_PER_SET blocks
//       .result-list__block     a block: ROWS_PER_BLOCK rows, with content-visibility so that
//                               off-screen blocks skip style and layout
//         a.result-list__row    a result row (a.result-list__group-heading is a folder's
//                               heading, in the "Grouped by folder" view)
import { escapeHtml } from "../shared/text.ts";
import { pathView } from "./display-settings.ts";
import {
  blockObserver,
  blockSetObserver,
  dressRow,
  type ResultPart,
  stopWatching,
  watchNewList,
} from "./observe.ts";
import { resultsCard } from "./page-elements.ts";
import type { ShownAnswer } from "./results.ts";
import { showDrawProgress } from "./status.ts";

/**
 * Rows per block. Each block is a div with content-visibility, so off-screen blocks skip layout.
 */
const ROWS_PER_BLOCK = 100;

/**
 * Blocks per block set (the outer div). Grouping blocks keeps the number of boxes the browser has
 * to track down to a few hundred, even for hundreds of thousands of results.
 */
const BLOCKS_PER_SET = 20;

/** How long, in ms, one task may spend drawing results before it yields to the browser. */
const DRAW_SLICE_MS = 12;

/**
 * The id of the current draw. Starting a new draw, or stopping (stopDrawing()), increments it,
 * which stops the old one.
 */
let drawId = 0;

/** Escapes text for HTML only when it contains a special character. Most paths contain none. */
const escapeIfNeeded = (text: string) => (/[&<"]/.test(text) ? escapeHtml(text) : text);

/**
 * Turns a path relative to the patch into the matching part of a URL. encodeURI leaves "#", "?"
 * and "&" alone, but in a file name they must be encoded too.
 */
const pathToHref = (path: string) => encodeURI(path).replace(/[#?&]/g, encodeURIComponent);

/**
 * Runs `callback` in a new task, after the browser has had a chance to handle input and paint.
 * A MessageChannel message is used rather than setTimeout(0), which browsers delay by at least
 * 4 ms once timeouts are nested.
 */
const runInNewTask = (callback: () => void) => {
  const channel = new MessageChannel();
  channel.port1.onmessage = callback;
  channel.port2.postMessage(0);
};

/**
 * Draws an answer's paths into a fresh result list.
 *
 * The rows go in one time slice (DRAW_SLICE_MS) per task, so even hundreds of thousands of rows
 * never freeze typing or scrolling, and find in page sees each block as soon as it is in. Starting
 * another draw (or clearing the search) stops this one.
 */
export function drawResults(answer: ShownAnswer) {
  const thisDraw = ++drawId;

  // The answer's paths, relative to the patch, one per line.
  const resultText = answer.paths;
  const resultList = newResultList(`result-list result-list--paths-${pathView}`);
  watchNewList(answer);
  if (!answer.pathCount) return;

  // The expected height of one row in px: 38 in search.css, more where paths wrap (the "Full path"
  // view and phones). A block reserves this much per row while the browser skips it
  // (contain-intrinsic-size), so the scrollbar stays about right.
  const rowHeight = pathView === "full" || matchMedia("(max-width:640px)").matches ? 52 : 38;
  const patchPrefix = `/${answer.patch}/`;
  const textLength = resultText.length;

  /** Where the next line of resultText starts. */
  let position = 0;
  /** How many rows have been drawn. */
  let rowsDrawn = 0;

  /** The block set being filled, and how many blocks and px of height it has so far. */
  let blockSet: ResultPart | null = null;
  let blocksInSet = 0;
  let setHeightPx = 0;

  /** The folder of the previous row, and that folder as HTML and as the start of a URL. */
  let lastFolder: string | null = null;
  let folderHtml = "";
  let folderHref = "";

  /**
   * How many lines from offset `from` on are files directly in `folder` (not in its subfolders).
   */
  const countFilesInFolder = (folder: string, from: number) => {
    let count = 0;
    while (from < textLength && resultText.startsWith(folder, from)) {
      const newline = resultText.indexOf("\n", from);
      const lineEnd = newline < 0 ? textLength : newline;

      // A "/" after the folder means this line is in a subfolder.
      const slash = resultText.indexOf("/", from + folder.length);
      if (slash >= 0 && slash < lineEnd) break;

      count++;
      from = lineEnd + 1;
    }
    return count;
  };

  /** Draws the next ROWS_PER_BLOCK lines as one block, into the current block set. */
  const drawBlock = () => {
    let html = "";
    let heightPx = 0;

    for (
      let rowIndex = 0;
      rowIndex < ROWS_PER_BLOCK && position < textLength;
      rowIndex++, rowsDrawn++
    ) {
      const newline = resultText.indexOf("\n", position);
      const path = resultText.slice(position, newline < 0 ? textLength : newline);
      const lineStart = position;
      position = newline < 0 ? textLength : newline + 1;

      const nameStart = path.lastIndexOf("/") + 1;
      const folder = path.slice(0, nameStart);

      // Paths come in tree order, so each folder's files are together. Only work the folder out
      // again when it changes.
      if (folder !== lastFolder) {
        lastFolder = folder;
        folderHtml = escapeIfNeeded(folder);
        folderHref = patchPrefix + pathToHref(folder);

        // "Grouped by folder": a heading with the folder (the patch name at the top level) and
        // how many of the results are directly in it.
        if (pathView === "grouped") {
          const headingName = folder ? folderHtml : escapeHtml(answer.patch);
          const fileCount = countFilesInFolder(folder, lineStart).toLocaleString();
          html +=
            `<a class="result-list__group-heading" href="${folderHref}">` +
            `<span>${headingName}</span><small>${fileCount}</small>` +
            "</a>";
          heightPx += 44;
        }
      }

      const name = escapeIfNeeded(path.slice(nameStart));
      const url = folderHref + pathToHref(path.slice(nameStart));

      // One row per view: just the name ("Grouped by folder"), the whole path ("Full path"), or
      // the name with its folder dimmed on the right ("Name and folder"; the U+200E marks are
      // explained in observe.ts dressRow).
      const rowStart = `<a class="result-list__row" href="${url}">`;
      if (pathView === "grouped") {
        html += `${rowStart}<span>${name}</span></a>`;
      } else if (pathView === "full") {
        html += `${rowStart}<span class="result-list__path">${folderHtml}<span>${name}</span></span></a>`;
      } else {
        html +=
          `${rowStart}<span>${name}</span>` +
          `<span class="result-list__folder">\u200e${folderHtml}\u200e</span></a>`;
      }
      heightPx += rowHeight;
    }

    // A block set is filled while it is off the page and goes in whole, so the page only changes
    // once every BLOCKS_PER_SET blocks. The very first one goes in at once, since it is on screen.
    if (!blockSet || blocksInSet === BLOCKS_PER_SET) {
      blockSet = document.createElement("div");
      blockSet.className = "result-list__block-set";
      blocksInSet = setHeightPx = 0;
      if (!resultList.firstChild) attachBlockSet();
    }

    // The block, and the block set, reserve their height while they are skipped.
    blockSet.insertAdjacentHTML(
      "beforeend",
      `<div class="result-list__block" style="contain-intrinsic-size:auto ${heightPx}px">${html}</div>`,
    );
    blockSet.style.containIntrinsicSize = `auto ${(setHeightPx += heightPx)}px`;

    if (++blocksInSet === BLOCKS_PER_SET || position >= textLength) attachBlockSet();
    // The first block set is already in the page; if it is on screen, watch its new block.
    else if (blockSet.isOnScreen) blockObserver.observe(blockSet.lastChild as Element);
  };

  /**
   * Puts the current block set into the list and starts watching it. If it is already in (the
   * first one), its newest block is watched instead, while the block set is on screen.
   */
  const attachBlockSet = () => {
    if (!blockSet!.isConnected) resultList.append(blockSet!), blockSetObserver.observe(blockSet!);
    else if (blockSet!.isOnScreen) blockObserver.observe(blockSet!.lastChild as Element);
  };

  /** Draws blocks for one time slice, then schedules the next slice until every row is in. */
  const drawSlice = () => {
    // A newer draw has started, or the drawing was stopped: stop.
    if (thisDraw !== drawId) return;

    const sliceStart = performance.now();
    do drawBlock();
    while (position < textLength && performance.now() - sliceStart < DRAW_SLICE_MS);

    // Show how far the drawing is on the bar along the search field. The bar only appears when
    // drawing takes more than one slice.
    showDrawProgress(position < textLength ? rowsDrawn / answer.pathCount : 1);

    if (position < textLength) runInNewTask(drawSlice);
  };

  drawSlice();

  // The first screenful is dressed at once (icons, thumbnails, highlights), so nothing on it
  // changes after it appears. 34 px is no more than any row's height, so this errs on the side of
  // a few extra rows; 900 px stands in when the window height is unknown.
  const firstBlock = resultList.querySelector(".result-list__block");
  let rowsToDress = Math.min(ROWS_PER_BLOCK, Math.ceil((innerHeight || 900) / 34) + 4);
  for (const row of firstBlock ? (firstBlock.children as HTMLCollectionOf<ResultPart>) : []) {
    if (rowsToDress-- <= 0) break;
    dressRow(row, answer);
  }
}

/**
 * Stops a draw in progress and the watching of its rows. The progress bar counts the drawing as
 * done.
 */
export function stopDrawing() {
  drawId++;
  showDrawProgress(1);
  stopWatching();
}

/**
 * Replaces the result list with a fresh, empty one and returns it. Swapping the old list out is
 * far cheaper than emptying it.
 *
 * @param className the new list's classes: "result-list", plus the path view
 *   ("result-list--paths-name", "result-list--paths-full", "result-list--paths-grouped") or
 *   "result-list--error"
 */
export function newResultList(className = "result-list") {
  const resultList = document.createElement("div");
  resultList.className = className;
  resultsCard.lastChild!.replaceWith(resultList);
  return resultList;
}
