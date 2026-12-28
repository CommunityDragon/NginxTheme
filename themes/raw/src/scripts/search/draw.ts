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
//
// drawResults() starts a draw; a ResultDraw, below it, does the drawing, one time slice at a time.
import { base } from "../shared/edition.ts";
import { escapeHtml } from "../shared/text.ts";
import { currentPathView } from "./display-settings.ts";
import {
  dressRow,
  type ResultPart,
  stopWatching,
  watchBlock,
  watchBlockSet,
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

// The height, in px, that a block reserves per row while the browser skips it
// (contain-intrinsic-size), so the scrollbar stays about right: a row is 38 in search.css, more
// where paths wrap (the "Full path" view and phones), and a folder heading a little more.
const ROW_PX = 38;
const WRAPPING_ROW_PX = 52;
const GROUP_HEADING_PX = 44;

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
  drawId += 1;
  const thisDraw = drawId;
  const resultList = newResultList(`result-list result-list--paths-${currentPathView()}`);
  watchNewList(answer);
  if (!answer.pathCount) {
    return;
  }

  new ResultDraw(answer, resultList, thisDraw).drawSlice();
  dressFirstScreen(resultList, answer);
}

/**
 * One draw of an answer into a result list. drawSlice() draws blocks for one time slice, then
 * schedules the next slice, until every row is in or another draw starts. drawBlock() draws
 * ROWS_PER_BLOCK rows and adds them to the block set being filled (addBlock()).
 */
class ResultDraw {
  /** The answer being drawn, and the list it goes into. */
  declare answer: ShownAnswer;
  declare resultList: HTMLElement;
  /** This draw's drawId: once drawId moves on, this draw stops. */
  declare id: number;

  /** The answer's paths, relative to the patch, one per line, and how long that text is. */
  declare resultText: string;
  declare textLength: number;
  /** "/<patch>/" (under the edition's base), the start of every row's URL. */
  declare patchPrefix: string;
  /** The height a block reserves per row, in px. */
  declare rowHeight: number;

  /** Where the next line of resultText starts, and how many rows have been drawn. */
  declare position: number;
  declare rowsDrawn: number;

  /** The block set being filled, and how many blocks and px of height it has so far. */
  declare blockSet: ResultPart | null;
  declare blocksInSet: number;
  declare setHeightPx: number;

  /** The folder of the previous row, and that folder as HTML and as the start of a URL. */
  declare lastFolder: string | null;
  declare folderHtml: string;
  declare folderHref: string;

  constructor(answer: ShownAnswer, resultList: HTMLElement, id: number) {
    this.answer = answer;
    this.resultList = resultList;
    this.id = id;

    this.resultText = answer.paths;
    this.textLength = answer.paths.length;
    this.patchPrefix = `${base}/${answer.patch}/`;
    const pathsWrap = currentPathView() === "full" || matchMedia("(max-width:640px)").matches;
    this.rowHeight = pathsWrap ? WRAPPING_ROW_PX : ROW_PX;

    this.position = 0;
    this.rowsDrawn = 0;

    this.blockSet = null;
    this.blocksInSet = 0;
    this.setHeightPx = 0;

    this.lastFolder = null;
    this.folderHtml = "";
    this.folderHref = "";
  }

  /** Draws blocks for one time slice, then schedules the next slice until every row is in. */
  drawSlice() {
    // A newer draw has started, or the drawing was stopped: stop.
    if (this.id !== drawId) {
      return;
    }

    const sliceStart = performance.now();
    do {
      this.drawBlock();
    } while (this.position < this.textLength && performance.now() - sliceStart < DRAW_SLICE_MS);

    // Show how far the drawing is on the bar along the search field. The bar only appears when
    // drawing takes more than one slice.
    const isDone = this.position >= this.textLength;
    showDrawProgress(isDone ? 1 : this.rowsDrawn / this.answer.pathCount);
    if (!isDone) {
      runInNewTask(() => this.drawSlice());
    }
  }

  /** Draws the next ROWS_PER_BLOCK lines as one block, into the current block set. */
  drawBlock() {
    const { resultText, textLength } = this;
    let html = "";
    let heightPx = 0;

    for (let rowIndex = 0; rowIndex < ROWS_PER_BLOCK && this.position < textLength; rowIndex++) {
      const lineStart = this.position;
      const newline = resultText.indexOf("\n", lineStart);
      const path = resultText.slice(lineStart, newline < 0 ? textLength : newline);
      this.position = newline < 0 ? textLength : newline + 1;
      this.rowsDrawn += 1;

      // Paths come in tree order, so each folder's files are together. Only work the folder out
      // again when it changes.
      const nameStart = path.lastIndexOf("/") + 1;
      const folder = path.slice(0, nameStart);
      if (folder !== this.lastFolder) {
        this.enterFolder(folder);
        if (currentPathView() === "grouped") {
          html += this.groupHeading(folder, lineStart);
          heightPx += GROUP_HEADING_PX;
        }
      }

      html += this.rowHtml(path, nameStart);
      heightPx += this.rowHeight;
    }

    this.addBlock(html, heightPx);
  }

  /** Makes `folder` the current folder, and works out its HTML and URL. */
  enterFolder(folder: string) {
    this.lastFolder = folder;
    this.folderHtml = escapeIfNeeded(folder);
    this.folderHref = this.patchPrefix + pathToHref(folder);
  }

  /**
   * "Grouped by folder": a heading with the folder (the patch name at the top level) and how many
   * of the results are directly in it. The folder's first line starts at offset `lineStart`.
   */
  groupHeading(folder: string, lineStart: number) {
    const headingName = folder ? this.folderHtml : escapeHtml(this.answer.patch);
    const fileCount = this.countFilesInFolder(folder, lineStart).toLocaleString();
    return (
      `<a class="result-list__group-heading" href="${this.folderHref}">` +
      `<span>${headingName}</span><small>${fileCount}</small>` +
      "</a>"
    );
  }

  /**
   * How many lines from offset `lineStart` on are files directly in `folder` (not in its
   * subfolders).
   */
  countFilesInFolder(folder: string, lineStart: number) {
    const { resultText, textLength } = this;
    let count = 0;
    let from = lineStart;
    while (from < textLength && resultText.startsWith(folder, from)) {
      const newline = resultText.indexOf("\n", from);
      const lineEnd = newline < 0 ? textLength : newline;

      // A "/" after the folder means this line is in a subfolder.
      const slash = resultText.indexOf("/", from + folder.length);
      if (slash >= 0 && slash < lineEnd) {
        break;
      }

      count++;
      from = lineEnd + 1;
    }
    return count;
  }

  /**
   * One row per view: just the name ("Grouped by folder"), the whole path ("Full path"), or the
   * name with its folder dimmed on the right ("Name and folder"; the U+200E marks are explained in
   * observe.ts dressRow). The name starts at `nameStart` in `path`.
   */
  rowHtml(path: string, nameStart: number) {
    const name = escapeIfNeeded(path.slice(nameStart));
    const url = this.folderHref + pathToHref(path.slice(nameStart));
    const rowStart = `<a class="result-list__row" href="${url}">`;
    if (currentPathView() === "grouped") {
      return `${rowStart}<span>${name}</span></a>`;
    }
    if (currentPathView() === "full") {
      return `${rowStart}<span class="result-list__path">${this.folderHtml}<span>${name}</span></span></a>`;
    }
    return (
      `${rowStart}<span>${name}</span>` +
      `<span class="result-list__folder">\u200e${this.folderHtml}\u200e</span></a>`
    );
  }

  /** Adds a block of rows, `html`, `heightPx` tall, to the block set being filled. */
  addBlock(html: string, heightPx: number) {
    if (!this.blockSet || this.blocksInSet === BLOCKS_PER_SET) {
      this.startBlockSet();
    }
    const blockSet = this.blockSet!;

    // The block, and the block set, reserve their height while they are skipped.
    blockSet.insertAdjacentHTML(
      "beforeend",
      `<div class="result-list__block" style="contain-intrinsic-size:auto ${heightPx}px">${html}</div>`,
    );
    this.setHeightPx += heightPx;
    blockSet.style.containIntrinsicSize = `auto ${this.setHeightPx}px`;

    this.blocksInSet += 1;
    if (this.blocksInSet === BLOCKS_PER_SET || this.position >= this.textLength) {
      this.attachBlockSet();
    } else if (blockSet.isOnScreen) {
      // The first block set is already in the page; if it is on screen, watch its new block.
      watchBlock(blockSet.lastChild as Element);
    }
  }

  /**
   * Starts a new block set. A block set is filled while it is off the page and goes in whole, so
   * the page only changes once every BLOCKS_PER_SET blocks. The very first one goes in at once,
   * since it is on screen.
   */
  startBlockSet() {
    this.blockSet = document.createElement("div");
    this.blockSet.className = "result-list__block-set";
    this.blocksInSet = 0;
    this.setHeightPx = 0;
    if (!this.resultList.firstChild) {
      this.attachBlockSet();
    }
  }

  /**
   * Puts the current block set into the list and starts watching it. If it is already in (the
   * first one), its newest block is watched instead, while the block set is on screen.
   */
  attachBlockSet() {
    const blockSet = this.blockSet!;
    if (!blockSet.isConnected) {
      this.resultList.append(blockSet);
      watchBlockSet(blockSet);
    } else if (blockSet.isOnScreen) {
      watchBlock(blockSet.lastChild as Element);
    }
  }
}

/**
 * Dresses the first screenful of `resultList` at once (icons, thumbnails, highlights), so nothing
 * on it changes after it appears. 34 px is no more than any row's height, so this errs on the
 * side of a few extra rows; 900 px stands in when the window height is unknown.
 */
function dressFirstScreen(resultList: HTMLElement, answer: ShownAnswer) {
  const firstBlock = resultList.querySelector(".result-list__block");
  let rowsToDress = Math.min(ROWS_PER_BLOCK, Math.ceil((innerHeight || 900) / 34) + 4);
  for (const row of firstBlock ? (firstBlock.children as HTMLCollectionOf<ResultPart>) : []) {
    if (rowsToDress <= 0) {
      break;
    }
    rowsToDress -= 1;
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
  resultsCard().lastChild!.replaceWith(resultList);
  return resultList;
}
