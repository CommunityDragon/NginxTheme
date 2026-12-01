// Every listing: long file names fitted to the name column (state/names.ts). Over 3000 rows it is
// also windowed (profile icons, summoner icons, ...): nginx has already sent every row; this reads
// them once into arrays, empties the table body and keeps a small pool of <tr> elements positioned
// over a body of the full height. The markup of each row matches nginx's, so the listing CSS
// (icons, columns, density) applies unchanged.
// Plain DOM on purpose: no framework is needed for a row pool.
//
// mount() sets up, in order:
// 1. fits the long names (every listing; the rest is for big ones);
// 2. reads the rows into arrays, empties the table body and exposes the arrays on
//    tbody.is-virtual (cd);
// 3. the row pool, measured and painted, repainted on scroll;
// 4. measures again on a resize or a density change (html class);
// 5. the toolbar filter (cd:filter) and the sort extension's reorder (cd:sort).

import type { Ctx } from "../../core/ext/api";
import { onScroll, scrollTop } from "../../core/scroll";
import { FILTER_EVENT, onEvent, SORT_EVENT } from "../../lib/events";
import { fitName, fitNames } from "./state/names";

/** a row's height until one is measured (and when one measures 0) */
const DEFAULT_ROW_HEIGHT = 38;
/** rows painted above and below the screen, so a fast scroll shows no gap */
const OVERSCAN_ROWS = 10;

/** the rows taken over from the table, one array per field; the sort extension reorders them */
interface VirtualRows {
  href: string[];
  name: string[];
  size: string[];
  date: string[];
}

/** fits the listing's names and, for a big listing, windows its rows */
export default function mount({ CD }: Ctx) {
  fitNames();
  if (!CD.isBigListing) {
    return;
  }
  const tableBody = document.querySelector<HTMLTableSectionElement>("#list tbody");
  if (!tableBody) {
    return;
  }

  const rows = takeOverRows(tableBody);
  const body = createVirtualBody(tableBody, rows);
  const listing = { rows, CD };

  let shownRows = rows.href.map((_, i) => i);
  let rowHeight = DEFAULT_ROW_HEIGHT;
  let bodyTop = 0;
  let isPaintQueued = false;
  const pool: HTMLTableRowElement[] = [];

  // layout reads happen only here (on start, resize, density change), never per scroll frame
  function measure() {
    rowHeight = measureRowHeight(pool[0] || addPoolRow(body, pool));
    bodyTop = body.getBoundingClientRect().top + scrollTop();
    body.style.height = `${shownRows.length * rowHeight}px`;
  }

  function paint() {
    isPaintQueued = false;
    const first = Math.max(0, Math.floor((scrollTop() - bodyTop) / rowHeight) - OVERSCAN_ROWS);
    const screenRows = Math.ceil(innerHeight / rowHeight);
    const count = Math.min(shownRows.length - first, screenRows + 2 * OVERSCAN_ROWS);
    while (pool.length < count) {
      addPoolRow(body, pool);
    }
    for (let k = 0; k < pool.length; k++) {
      const poolRow = pool[k];
      poolRow.hidden = k >= count;
      if (!poolRow.hidden) {
        fillRow(poolRow, shownRows[first + k], listing);
        poolRow.style.transform = `translateY(${(first + k) * rowHeight}px)`;
      }
    }
  }

  function schedulePaint() {
    if (!isPaintQueued) {
      isPaintQueued = true;
      requestAnimationFrame(paint);
    }
  }

  function remeasure() {
    measure();
    schedulePaint();
  }

  // the toolbar filter (core sends cd:filter for big listings); the sort extension reorders the
  // arrays in place, which also needs a fresh filter
  const showFilterCount = filterCounter(CD, rows.name.length);
  const filterInput = document.getElementById("filt") as HTMLInputElement | null;
  function applyFilter(query: string) {
    shownRows = matchingRows(rows.name, query);
    for (const poolRow of pool) {
      delete poolRow.dataset.i;
    }
    body.style.height = `${shownRows.length * rowHeight}px`;
    showFilterCount(query, shownRows.length);
    paint();
  }

  measure();
  paint();
  onScroll(schedulePaint);
  addEventListener("resize", remeasure, { passive: true });
  new MutationObserver(remeasure).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  onEvent(FILTER_EVENT, (query) => applyFilter(query || ""));
  onEvent(SORT_EVENT, () => applyFilter(filterInput?.value.trim().toLowerCase() || ""));
}

/** reads the table's rows into arrays and empties the table body, all but the parent row */
function takeOverRows(tableBody: HTMLTableSectionElement): VirtualRows {
  const rows: VirtualRows = { href: [], name: [], size: [], date: [] };
  let parentRow: HTMLTableRowElement | null = null;

  for (const sourceRow of tableBody.rows) {
    const link = sourceRow.cells[0]?.firstElementChild as HTMLAnchorElement | null;
    const linkHref = link?.getAttribute("href");
    if (!link || !linkHref) {
      continue;
    }
    if (linkHref.split("?")[0] === "../") {
      parentRow = sourceRow;
      continue;
    }
    rows.href.push(linkHref);
    rows.name.push(link.title || link.textContent || "");
    // boot formats the first rows as they stream in, keeping nginx's text in data-s / data-d
    const [, sizeCell, dateCell] = sourceRow.cells;
    rows.size.push(sizeCell?.dataset.s || sizeCell?.textContent || "");
    rows.date.push(dateCell?.dataset.d || dateCell?.textContent || "");
  }

  tableBody.replaceChildren(...(parentRow ? [parentRow] : []));
  return rows;
}

/** the body the pool rows are placed in, of the full height, after the emptied table body */
function createVirtualBody(tableBody: HTMLTableSectionElement, rows: VirtualRows) {
  const body = document.createElement("tbody");
  body.className = "is-virtual";
  body.style.position = "relative";
  tableBody.after(body);
  // hook for the grid and details extensions: the rows live here once the table body is emptied
  Object.assign(body, { cd: rows });
  return body;
}

function addPoolRow(body: HTMLElement, pool: HTMLTableRowElement[]) {
  const poolRow = document.createElement("tr");
  poolRow.style.cssText = "position:absolute;left:0;right:0;top:0;content-visibility:visible";
  poolRow.innerHTML = '<td class="link"><a></a></td><td class="size"></td><td class="date"></td>';
  body.append(poolRow);
  pool.push(poolRow);
  return poolRow;
}

function measureRowHeight(probe: HTMLTableRowElement) {
  probe.style.visibility = "hidden";
  const height = probe.offsetHeight || DEFAULT_ROW_HEIGHT;
  probe.style.visibility = "";
  return height;
}

/** writes row rowIndex into a pool row, unless it already shows it */
function fillRow(
  poolRow: HTMLTableRowElement,
  rowIndex: number,
  { rows, CD }: { rows: VirtualRows; CD: CDGlobal },
) {
  if (poolRow.dataset.i === String(rowIndex)) {
    return;
  }

  poolRow.dataset.i = String(rowIndex);
  const link = poolRow.cells[0].firstElementChild as HTMLAnchorElement;
  const fileName = rows.name[rowIndex];
  // a sorted listing writes folders as "x/?C=M&O=A"
  const isFolder = rows.href[rowIndex].split("?")[0].endsWith("/");
  link.href = rows.href[rowIndex];
  link.title = fileName;
  poolRow.className = isFolder ? "is-folder" : "";

  // named as CD.enhanceListing names the rows: the stem is cut in the middle, its end and the
  // extension stay; the size first: fitName() counts it in the name's room
  poolRow.cells[1].textContent = CD.formatSize(rows.size[rowIndex]);
  if (isFolder) {
    link.textContent = fileName.replace(/\/$/, "");
  } else {
    CD.splitFileName(link, fileName);
    fitName(link);
  }

  poolRow.cells[2].title = CD.formatDate(rows.date[rowIndex], 1);
  poolRow.cells[2].textContent = CD.formatDate(rows.date[rowIndex]);
}

/** shows a filter's result in the toolbar: the empty notice, and "{n} of {total}" as the count */
function filterCounter(CD: CDGlobal, total: number) {
  const emptyNotice = document.getElementById("empty");
  const countLabel = document.getElementById("cnt");
  const totalText = countLabel?.textContent || "";
  return (query: string, shown: number) => {
    if (emptyNotice) {
      emptyNotice.hidden = shown > 0;
    }
    if (!countLabel) {
      return;
    }
    countLabel.textContent = query
      ? CD.format(CD.t("list.of", "{n} of {total}"), {
          n: shown.toLocaleString(CD.lang),
          total: total.toLocaleString(CD.lang),
        })
      : totalText;
  };
}

/** the indexes of the names that contain the query (every one for an empty query) */
function matchingRows(names: string[], query: string) {
  const matching: number[] = [];
  for (let i = 0; i < names.length; i++) {
    if (!query || names[i].toLowerCase().includes(query)) {
      matching.push(i);
    }
  }
  return matching;
}
