// The listing's filter field: hides rows in place; a huge listing hands the query to the vlist
// extension (cd:filter). main.ts imports it for that alone.
import { FILTER_EVENT, sendEvent } from "../lib/events";
import { scroller, scrollTop } from "../lib/scroll";
import { $, CD, doc, hasClass, rectOf } from "./dom";

/** the gap kept between the toolbar and the results, in px */
const RESULTS_GAP = 8;

const filterInput = $<HTMLInputElement>("filt");
const emptyNote = $("empty");
const counter = $("cnt");
const totalText = counter?.textContent || "";

// On a folder page "/" goes to the filter (its hint says so); elsewhere it opens search. Registered
// before the extension host's keys, which skip a key taken here.
doc.addEventListener("keydown", focusOnSlash);

if (filterInput) {
  let frameRequest = 0;
  filterInput.addEventListener("input", () => {
    cancelAnimationFrame(frameRequest);
    frameRequest = requestAnimationFrame(() => applyFilter(filterInput));
  });
}

function focusOnSlash(e: KeyboardEvent) {
  const isPlainSlash = e.key === "/" && !(e.ctrlKey || e.metaKey || e.altKey);
  if (!isPlainSlash || CD.pageType !== "dir" || !filterInput?.offsetParent) {
    return;
  }
  const isTyping = (e.target as Element).closest?.(
    "input,textarea,select,[contenteditable],dialog,[role=dialog],#searchRoot",
  );
  if (isTyping) {
    return;
  }
  e.preventDefault();
  filterInput.focus();
}

/** shows the rows whose name holds the query; a huge listing hands the query to vlist */
function applyFilter(input: HTMLInputElement) {
  const query = input.value.trim().toLowerCase();
  if (CD.isBigListing) {
    sendEvent(FILTER_EVENT, query);
    scrollToResults(input);
    return;
  }
  const rows = (doc.querySelector("#list tbody") as HTMLTableSectionElement | null)?.rows;
  if (!rows) {
    return;
  }
  const shown = filterRows(rows, query);
  if (emptyNote) {
    emptyNote.hidden = shown > 0;
  }
  if (counter) {
    counter.textContent = query === "" ? totalText : shownText(shown);
  }
  scrollToResults(input);
}

/** hides each row that does not match; returns how many show */
function filterRows(rows: HTMLCollectionOf<HTMLTableRowElement>, query: string) {
  let shown = 0;
  for (const row of rows) {
    if (row.className === "up") {
      continue;
    }
    const link = row.cells[0]?.firstElementChild as HTMLAnchorElement | null;
    const name = link?.title || link?.textContent || "";
    const isMatch = query === "" || name.toLowerCase().includes(query);
    if (row.hidden === isMatch) {
      row.hidden = !isMatch;
    }
    if (isMatch) {
      shown++;
    }
  }
  return shown;
}

/** "12 of 340" */
function shownText(shown: number) {
  return CD.format(CD.t("list.of", "{n} of {total}"), {
    n: shown.toLocaleString(CD.lang),
    total: CD.rowCount.toLocaleString(CD.lang),
  });
}

/**
 * Typing deep in a long folder (phones: the toolbar rides under the nav, details.css
 * html.is-toolbar-stuck) the results start right under the filter; else the page, now shorter, is
 * left at its footer.
 */
function scrollToResults(input: HTMLInputElement) {
  const toolbar = input.closest(".toolbar");
  const list = $(hasClass("is-grid-view") ? "grid" : "list");
  if (!toolbar || !list) {
    return;
  }
  const y = rectOf(list).top - bottomOf(toolbar) - RESULTS_GAP;
  // scrollTo: iPhone Safari 26 applies an instant scrollBy of #sc a second time, later
  if (y < 0) {
    scroller().scrollTo({ top: scrollTop() + y, behavior: "instant" });
  }
}

/** where the toolbar ends on screen. One that rides under the nav is pushed off by the end of a short list, so it
 *  is measured from where it rides */
function bottomOf(toolbar: Element) {
  const { position, top } = getComputedStyle(toolbar);
  const box = rectOf(toolbar);
  return position === "sticky" ? Number.parseFloat(top) + box.height : box.bottom;
}
