// Finishing the result rows that are on screen, and moving between rows with the arrow keys.
//
// draw.ts puts every result into the page as plain text, which is fast. A row only gets its icon,
// thumbnail and match highlights ("dressing" it) once it has stayed on screen for a moment, so
// scrolling quickly through a long list does no extra work. Three IntersectionObservers decide
// when: one for the block sets, one for the blocks inside the block sets on screen, and one for
// the rows inside the blocks on screen.
import { base } from "../shared/edition.ts";
import { iconHtml, nameHtml } from "../shared/icons.ts";
import { escapeHtml } from "../shared/text.ts";
import { currentPathView } from "./display-settings.ts";
import type { ShownAnswer } from "./results.ts";

/**
 * An element of the result list (a block set, a block, a row or a folder heading), with two flags
 * that this file sets on it:
 * - isOnScreen: this block set or block is on screen, so its children are being watched;
 * - isDressed: this row or folder heading already has its icon and match highlights.
 */
export type ResultPart = HTMLElement & { isOnScreen?: boolean; isDressed?: boolean };

/** An IntersectionObserver entry for one of the result list's parts. */
type ResultPartEntry = IntersectionObserverEntry & { target: ResultPart };

/**
 * How long, in ms, a row must stay on screen before it gets its icon and match highlights, so
 * rows that only scroll past cost nothing.
 */
const DWELL_MS = 150;

/** Watches every block set (.result-list__block-set). draw.ts adds each one (watchBlockSet()). */
let blockSetObserver: IntersectionObserver;
/**
 * Watches the blocks (.result-list__block) of the block sets that are on screen. draw.ts adds a
 * new block of a block set that is on screen (watchBlock()).
 */
let blockObserver: IntersectionObserver;
/** Watches the rows of the blocks that are on screen. */
let rowObserver: IntersectionObserver;

/** For each row on screen that is still waiting to be dressed: its dwell timer. */
const dwellTimers = new Map<Element, number>();

/**
 * Rows that come on screen within this many ms of the results starting to draw are part of the
 * first screenful, so they are dressed at once instead of after DWELL_MS.
 */
const FIRST_SCREENFUL_MS = 300;

/**
 * Starts watching a new result list, the rows of `answer`, with new observers. draw.ts calls it
 * whenever it starts a list.
 *
 * A row counts as seen only once it has stayed on screen for DWELL_MS, so scrolling past draws
 * nothing extra. Only block sets are always watched. Their blocks are watched only while the block
 * set is on screen, and a block's rows only while the block is.
 */
export function watchNewList(answer: ShownAnswer) {
  stopWatching();
  const listStartTime = performance.now();
  rowObserver = new IntersectionObserver(dressRowsOnScreen(answer, listStartTime));
  // A block that leaves the screen cancels its rows' dwell timers.
  blockObserver = new IntersectionObserver(watchChildrenWhileOnScreen(rowObserver, cancelDwell));
  // A block set that leaves the screen also stops watching the rows of its blocks that were on
  // screen, since the block observer won't report those blocks leaving any more.
  blockSetObserver = new IntersectionObserver(
    watchChildrenWhileOnScreen(blockObserver, stopWatchingBlockRows),
  );
}

/** Starts watching a new block set of the result list. */
export function watchBlockSet(blockSet: Element) {
  blockSetObserver.observe(blockSet);
}

/** Starts watching a new block of a block set that is on screen. */
export function watchBlock(block: Element) {
  blockObserver.observe(block);
}

/** Stops watching the result list: the observers, and the rows waiting to be dressed. */
export function stopWatching() {
  for (const timer of dwellTimers.values()) {
    clearTimeout(timer);
  }
  dwellTimers.clear();
  for (const observer of [blockSetObserver, blockObserver, rowObserver]) {
    observer?.disconnect();
  }
}

/**
 * Makes the row observer's callback for the list of `answer`, started at `listStartTime`. A row
 * that comes on screen is dressed once it has stayed there for DWELL_MS, or at once in the first
 * screenful. A row that leaves the screen before that cancels its timer.
 */
function dressRowsOnScreen(answer: ShownAnswer, listStartTime: number) {
  return (entries: IntersectionObserverEntry[]) => {
    const isFirstScreenful = performance.now() - listStartTime < FIRST_SCREENFUL_MS;
    for (const { target: row, isIntersecting: isOnScreen } of entries as ResultPartEntry[]) {
      if (!isOnScreen) {
        cancelDwell(row);
      } else if (isFirstScreenful) {
        rowObserver.unobserve(row);
        dressRow(row, answer);
      } else if (!dwellTimers.has(row)) {
        dwellTimers.set(
          row,
          setTimeout(() => dressAfterDwell(row, answer), DWELL_MS),
        );
      }
    }
  };
}

/** Dresses a row that has stayed on screen for DWELL_MS, fading its icon in. */
function dressAfterDwell(row: ResultPart, answer: ShownAnswer) {
  dwellTimers.delete(row);
  rowObserver.unobserve(row);
  dressRow(row, answer, true);
}

/** Cancels a row's dwell timer, when it leaves the screen before the timer fires. */
function cancelDwell(row: Element) {
  clearTimeout(dwellTimers.get(row));
  dwellTimers.delete(row);
}

/**
 * Makes the callback for an observer of containers (block sets or blocks). When a container
 * comes on screen, its children that aren't dressed yet start being watched by
 * `childObserver`. When it leaves, they stop being watched, and `onChildLeave` runs for each.
 */
function watchChildrenWhileOnScreen(
  childObserver: IntersectionObserver,
  onChildLeave: (child: ResultPart) => void,
) {
  return (entries: IntersectionObserverEntry[]) => {
    for (const { target: container, isIntersecting: isOnScreen } of entries as ResultPartEntry[]) {
      // Nothing changed for this container.
      if (!isOnScreen === !container.isOnScreen) {
        continue;
      }

      container.isOnScreen = isOnScreen;
      for (const child of container.children as HTMLCollectionOf<ResultPart>) {
        if (child.isDressed) {
          continue;
        }
        if (isOnScreen) {
          childObserver.observe(child);
        } else {
          childObserver.unobserve(child);
          onChildLeave(child);
        }
      }
    }
  };
}

/**
 * For a block whose block set left the screen: if the block was on screen, stops watching its rows
 * and cancels their dwell timers.
 */
function stopWatchingBlockRows(block: ResultPart) {
  if (!block.isOnScreen) {
    return;
  }
  block.isOnScreen = false;
  for (const row of block.children) {
    rowObserver.unobserve(row);
    cancelDwell(row);
  }
}

/**
 * Gives a row (or a folder heading) its icon, thumbnail and match highlights, once.
 *
 * @param answer the answer the row is part of: its patch, and the query to highlight
 * @param fadeIn fade the icon in (class "is-fading-in"); rows of the first screenful show theirs at
 * once
 */
export function dressRow(row: ResultPart, answer: ShownAnswer, fadeIn?: boolean) {
  if (row.isDressed) {
    return;
  }
  row.isDressed = true;
  row.classList.add("is-dressed");
  if (fadeIn) {
    row.classList.add("is-fading-in");
  }

  // The row's href is "/<patch>/<path>", under the edition's base. Cut off "/<patch>/" to get the
  // path inside the patch.
  const url = row.getAttribute("href")!.slice(base.length);
  const path = decodeURIComponent(url.slice(answer.patch.length + 2));
  const ranges = matchRanges(path, answer.query, answer.regex);

  // Where the name starts. A folder path ends in "/", so that one is skipped.
  const nameStart = path.lastIndexOf("/", path.length - 2) + 1;

  /** The match ranges that overlap path[from, to), clipped to it and made relative to `from`. */
  const rangesWithin = (from: number, to: number): [number, number][] =>
    ranges
      .filter(([start, end]) => end > from && start < to)
      .map(([start, end]) => [Math.max(start, from) - from, Math.min(end, to) - from]);

  // A folder heading (the "Grouped by folder" view): highlight the whole folder path, add the
  // folder icon, and stop.
  if (row.classList.contains("result-list__group-heading")) {
    if (path) {
      (row.firstChild as Element).innerHTML = highlightHtml(path, rangesWithin(0, path.length));
    }
    return row.insertAdjacentHTML("afterbegin", '<i class="file-icon file-icon--folder"></i>');
  }

  const name = path.slice(nameStart);
  const folderMarkup = highlightHtml(path.slice(0, nameStart), rangesWithin(0, nameStart));
  const nameMarkup = nameHtml(name, rangesWithin(nameStart, path.length));
  const iconMarkup = iconHtml(name, url);

  // The same layout as draw.ts gives each view. In the default view the folder is wrapped in
  // left-to-right marks (U+200E), so the right-to-left trick CSS uses to cut off its start
  // doesn't move the slashes.
  const pathView = currentPathView();
  if (pathView === "full") {
    row.innerHTML = `${iconMarkup}<span class="result-list__path">${folderMarkup}<wbr>${nameMarkup}</span>`;
  } else if (pathView === "grouped") {
    row.innerHTML = iconMarkup + nameMarkup;
  } else {
    row.innerHTML = `${iconMarkup}${nameMarkup}<span class="result-list__folder">\u200e${folderMarkup}\u200e</span>`;
  }
}

/**
 * The next (or previous) result row after `row`, across blocks, block sets and folder headings.
 * Returns null at either end of the list.
 */
export function adjacentRow(row: Element, downward: boolean): HTMLElement | null {
  const siblingKey = downward ? "nextElementSibling" : "previousElementSibling";
  const childKey = downward ? "firstElementChild" : "lastElementChild";

  for (let current = row; ; ) {
    // Step to the next sibling. At the end of a block or block set, climb to its parent and take
    // the parent's sibling instead. Reaching the list itself (.result-list) means there is no next
    // row.
    let sibling = current[siblingKey];
    let ancestor = current;
    while (!sibling) {
      ancestor = ancestor.parentNode as Element;
      if (ancestor.classList.contains("result-list")) {
        return null;
      }
      sibling = ancestor[siblingKey];
    }

    // Climb down into blocks and block sets until a row or folder heading is reached.
    while (!sibling.matches(".result-list__row,.result-list__group-heading")) {
      sibling = sibling[childKey]!;
    }

    if (sibling.classList.contains("result-list__row")) {
      return sibling as HTMLElement;
    }

    // A folder heading isn't a row: keep going past it.
    current = sibling;
  }
}

/** The [start, end) ranges of `path` that `query` matches, sorted by start. */
function matchRanges(path: string, query: string, isRegex: boolean) {
  const ranges: [number, number][] = [];

  if (isRegex) {
    try {
      const pattern = new RegExp(query, "gi");
      // At most 20 matches per path.
      for (
        let match: RegExpExecArray | null, count = 0;
        (match = pattern.exec(path)) && count < 20;
        count++
      ) {
        // A match of the whole path is nothing worth pointing at.
        if (match[0].length === path.length) {
          break;
        }
        if (match[0]) {
          ranges.push([match.index, match.index + match[0].length]);
        }
        // An empty match doesn't move lastIndex, so move it by hand to avoid looping forever.
        else {
          pattern.lastIndex++;
        }
      }
    } catch {}
    return ranges;
  }

  // A plain query: each word (split on spaces and "*") is matched case-insensitively, everywhere
  // it occurs.
  const lowerPath = path.toLowerCase();
  for (const term of query.toLowerCase().split(/[\s*]+/)) {
    if (term) {
      for (
        let index = lowerPath.indexOf(term);
        index >= 0;
        index = lowerPath.indexOf(term, index + term.length)
      ) {
        ranges.push([index, index + term.length]);
      }
    }
  }
  return ranges.sort((left, right) => left[0] - right[0]);
}

/**
 * Returns `text` as escaped HTML, with each of the given character ranges wrapped in <mark>.
 *
 * @param ranges sorted [start, end) ranges, as matchRanges() returns them. A range that starts
 *   inside the previous one is skipped.
 */
function highlightHtml(text: string, ranges: [number, number][]) {
  let html = "";
  let position = 0;
  for (const [start, end] of ranges) {
    if (start < position) {
      continue;
    }
    const textBefore = escapeHtml(text.slice(position, start));
    const markedPart = escapeHtml(text.slice(start, end));
    html += `${textBefore}<mark>${markedPart}</mark>`;
    position = end;
  }
  return html + escapeHtml(text.slice(position));
}
