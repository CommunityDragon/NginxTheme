// The rows of the listing nginx streams: names, sizes and dates as the page shows them. The first
// ones are written as they arrive, before the browser paints them (watchRows). A long folder's
// others follow in the browser's idle time (formatLater), so that no phone stands still for them;
// those the reader scrolls to go first. No raw nginx row ever shows.
import { ROWS_EVENT, sendEvent } from "../lib/events";
import { formatDate, formatSize } from "./dates";
import { $, doc } from "./dom";
import { lang } from "./locale";
import { hasNoList, pageType } from "./route";
import { t } from "./text";

/** the rows done before the first paint: more than any screen shows */
const FIRST_ROWS = 100;
/** rows done between two looks at the time that is left */
const ROWS_AT_ONCE = 8;
/** rows this far above and below the screen are done as the reader scrolls, px */
const NEAR_SCREEN = 400;
/** a long name keeps at least this many of its stem's last characters */
const KEPT_STEM_END = 6;

let rowObserver: MutationObserver | undefined;
/** the first of the rows that are not done */
let nextRow = 0;

export const tableBody = () => doc.querySelector<HTMLTableSectionElement>("#list tbody");

/** a row's link and its address. A sorted listing (?C=M&O=A) carries its order into the folder links
 *  ("x/?C=M&O=A"): the path alone tells what it is */
export function rowLink(row: HTMLTableRowElement) {
  const link = row.cells[0]?.firstElementChild as HTMLAnchorElement | null;
  return { link, href: (link?.getAttribute("href") || "").split("?")[0] };
}

/** started by CD.fillCrumbs; CD.enhanceListing ends it (formatFirstRows) */
export function watchRows() {
  if (rowObserver || pageType !== "dir" || hasNoList) {
    return;
  }
  // all but the last: it may still be streaming
  rowObserver = new MutationObserver(() => formatUpTo(-1));
  rowObserver.observe($("center"), { childList: true, subtree: true });
}

/** the rows of the first screens, once every row is there */
export function formatFirstRows() {
  rowObserver?.disconnect();
  formatUpTo(0);
}

function formatUpTo(fromEnd: number) {
  const rows = tableBody()?.rows;
  const end = Math.min((rows?.length || 0) + fromEnd, FIRST_ROWS);
  for (; rows && nextRow < end; nextRow++) {
    formatRow(rows[nextRow]);
  }
  if (nextRow === FIRST_ROWS) {
    rowObserver?.disconnect();
  }
}

/** the rows after the first ones, a few at a time */
export function formatLater({ rows }: HTMLTableSectionElement) {
  const waiting = [...rows].slice(nextRow);
  if (waiting.length === 0) {
    return;
  }
  const whenIdle: (work: (deadline?: IdleDeadline) => void) => void =
    window.requestIdleCallback || setTimeout;

  const formatSome = (deadline?: IdleDeadline) => {
    do {
      formatRows(waiting.splice(0, ROWS_AT_ONCE));
    } while (waiting.length > 0 && deadline && deadline.timeRemaining() > 2);
    if (waiting.length > 0) {
      whenIdle(formatSome);
    } else {
      stop.abort();
    }
  };
  const formatAll = () => formatRows(waiting.splice(0));

  const stop = new AbortController();
  const options = { capture: true, passive: true, signal: stop.signal };
  addEventListener("scroll", () => formatRows(rowsNearScreen(rows)), options);
  // the filter brings rows up from far below, and paper shows them all
  addEventListener("input", ({ target }) => target === $("filt") && formatAll(), options);
  addEventListener("beforeprint", formatAll, options);
  whenIdle(formatSome);
}

/** all rows are as high as the first one near the screen; none while the list does not show */
function rowsNearScreen(rows: HTMLCollectionOf<HTMLTableRowElement>) {
  let first = 0;
  let end = rows.length;
  while (first < end) {
    const middle = (first + end) >> 1;
    if (rows[middle].getBoundingClientRect().bottom < -NEAR_SCREEN) {
      first = middle + 1;
    } else {
      end = middle;
    }
  }
  const height = rows[first]?.offsetHeight;
  const count = height ? Math.ceil((innerHeight + 2 * NEAR_SCREEN) / height) : 0;
  return [...rows].slice(first, first + count);
}

/** formats the rows that are not done, and tells of them (vlist fits their names) */
function formatRows(rows: HTMLTableRowElement[]) {
  const done = rows.filter(formatRow);
  if (done.length > 0) {
    sendEvent(ROWS_EVENT, done);
  }
}

/** writes one row's name, size and date; false for a row that is done */
function formatRow(row: HTMLTableRowElement) {
  const { link, href } = rowLink(row);
  if (!link || row.cells[2]?.dataset.d !== undefined) {
    return false;
  }
  if (href === "../") {
    row.className = "up";
    // nginx's English text becomes the label too (copy, find in page); the shown one is CSS
    // (--t-up), and aria-label keeps that ::after out of the accessible name
    const label = t("list.parent", "Parent folder");
    link.ariaLabel = label;
    link.textContent = label;
    return true;
  }

  formatCells(row);
  // fancyindex truncates long names in the text; the title attribute has the full one
  const name = link.title || link.textContent || "";
  if (href.endsWith("/")) {
    row.className = "is-folder";
    link.textContent = name.replace(/\/$/, "");
  } else {
    splitFileName(link, name);
  }
  return true;
}

/** the size and date in the UI language; nginx's own text stays in data-s / data-d (lib/rows.ts
 *  reads them) */
function formatCells(row: HTMLTableRowElement) {
  const sizeCell = row.cells[1];
  if (sizeCell && lang !== "en") {
    sizeCell.dataset.s = sizeCell.textContent || "";
    sizeCell.textContent = formatSize(sizeCell.dataset.s);
  }
  const dateCell = row.cells[2];
  if (dateCell) {
    const dateText = dateCell.textContent || "";
    dateCell.dataset.d = dateText;
    dateCell.title = formatDate(dateText, 1);
    dateCell.textContent = formatDate(dateText);
  }
}

/** CD.splitFileName: fills the link with the name, a long one cut in the middle of the stem. The
 *  head gives way (its ellipsis); the stem's last characters (a closing number, else 6) and the
 *  extension stay, so foo_v1.png and foo_v2.png, foo.bin and foo.bin.json still differ. The vlist
 *  extension names its rows with it too. */
export function splitFileName(link: HTMLElement, name: string) {
  const dot = name.lastIndexOf(".");
  if (dot < 1) {
    link.textContent = name;
    return;
  }
  const stem = name.slice(0, dot);
  const closingNumber = (/\d{0,8}$/.exec(stem) as RegExpExecArray)[0];
  const headEnd = Math.max(0, dot - Math.max(KEPT_STEM_END, closingNumber.length));
  link.replaceChildren(
    nameSpan("file-name__base", stem.slice(0, headEnd)),
    nameSpan("file-name__tail", stem.slice(headEnd)),
    nameSpan("file-name__extension", name.slice(dot)),
  );
}

function nameSpan(className: string, text: string) {
  const span = doc.createElement("span");
  span.className = className;
  span.textContent = text;
  return span;
}
