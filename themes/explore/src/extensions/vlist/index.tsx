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

/** fits the listing's names and, for a big listing, windows its rows */
export default function mount({ CD }: Ctx) {
  fitNames();
  if (!CD.isBigListing) return;
  const doc = document;
  const tableBody = doc.querySelector<HTMLTableSectionElement>("#list tbody");
  if (!tableBody) return;
  const href: string[] = [];
  const name: string[] = [];
  const size: string[] = [];
  const date: string[] = [];
  let parentRow: HTMLTableRowElement | null = null;
  for (const sourceRow of tableBody.rows) {
    const link = sourceRow.cells[0]?.firstElementChild as HTMLAnchorElement | null;
    const linkHref = link?.getAttribute("href");
    if (!link || !linkHref) continue;
    if (linkHref.split("?")[0] === "../") {
      parentRow = sourceRow;
      continue;
    }
    href.push(linkHref);
    name.push(link.title || link.textContent || "");
    // boot formats the first rows as they stream in, keeping nginx's text in data-s / data-d
    const [, sizeCell, dateCell] = sourceRow.cells;
    size.push(sizeCell?.dataset.s || sizeCell?.textContent || "");
    date.push(dateCell?.dataset.d || dateCell?.textContent || "");
  }
  tableBody.replaceChildren(...(parentRow ? [parentRow] : []));
  const body = doc.createElement("tbody");
  body.className = "is-virtual";
  body.style.position = "relative";
  tableBody.after(body);
  // hook for the grid and details extensions: the rows live here once the table body is emptied
  Object.assign(body, { cd: { href, name, size, date } });

  let shownRows = href.map((_, i) => i);
  let rowHeight = 38;
  let bodyTop = 0;
  const pool: HTMLTableRowElement[] = [];
  const addPoolRow = () => {
    const poolRow = doc.createElement("tr");
    poolRow.style.cssText = "position:absolute;left:0;right:0;top:0;content-visibility:visible";
    poolRow.innerHTML = '<td class="link"><a></a></td><td class="size"></td><td class="date"></td>';
    body.append(poolRow);
    pool.push(poolRow);
    return poolRow;
  };
  const fill = (poolRow: HTMLTableRowElement, rowIndex: number) => {
    if (poolRow.dataset.i === String(rowIndex)) return;
    poolRow.dataset.i = String(rowIndex);
    const link = poolRow.cells[0].firstElementChild as HTMLAnchorElement;
    const fileName = name[rowIndex];
    // a sorted listing writes folders as "x/?C=M&O=A"
    const isFolder = href[rowIndex].split("?")[0].endsWith("/");
    link.href = href[rowIndex];
    link.title = fileName;
    poolRow.className = isFolder ? "is-folder" : "";
    // named as CD.enhanceListing names the rows: the stem is cut in the middle, its end and the
    // extension stay; the size first: fitName() counts it in the name's room
    poolRow.cells[1].textContent = CD.formatSize(size[rowIndex]);
    if (isFolder) link.textContent = fileName.replace(/\/$/, "");
    else {
      CD.splitFileName(link, fileName);
      fitName(link);
    }
    poolRow.cells[2].title = CD.formatDate(date[rowIndex], 1);
    poolRow.cells[2].textContent = CD.formatDate(date[rowIndex]);
  };

  // layout reads happen only here (on start, resize, density change), never per scroll frame
  const measure = () => {
    const probe = pool[0] || addPoolRow();
    probe.style.visibility = "hidden";
    rowHeight = probe.offsetHeight || 38;
    probe.style.visibility = "";
    bodyTop = body.getBoundingClientRect().top + scrollTop();
    body.style.height = `${shownRows.length * rowHeight}px`;
  };
  let queued = false;
  const paint = () => {
    queued = false;
    const first = Math.max(0, Math.floor((scrollTop() - bodyTop) / rowHeight) - 10);
    const count = Math.min(shownRows.length - first, Math.ceil(innerHeight / rowHeight) + 20);
    while (pool.length < count) addPoolRow();
    for (let k = 0; k < pool.length; k++) {
      const poolRow = pool[k];
      if (k >= count) {
        poolRow.hidden = true;
        continue;
      }
      poolRow.hidden = false;
      fill(poolRow, shownRows[first + k]);
      poolRow.style.transform = `translateY(${(first + k) * rowHeight}px)`;
    }
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  };
  measure();
  paint();
  onScroll(schedule);
  const remeasure = () => {
    measure();
    schedule();
  };
  addEventListener("resize", remeasure, { passive: true });
  new MutationObserver(remeasure).observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });

  // filter from the toolbar (core dispatches cd:filter for big listings)
  const emptyNotice = doc.getElementById("empty");
  const countLabel = doc.getElementById("cnt");
  const totalText = countLabel?.textContent || "";
  const filterInput = doc.getElementById("filt") as HTMLInputElement | null;
  const applyFilter = (query: string) => {
    shownRows = [];
    for (let i = 0; i < name.length; i++)
      if (!query || name[i].toLowerCase().includes(query)) shownRows.push(i);
    for (const poolRow of pool) delete poolRow.dataset.i;
    body.style.height = `${shownRows.length * rowHeight}px`;
    if (emptyNotice) emptyNotice.hidden = shownRows.length > 0;
    if (countLabel)
      countLabel.textContent = query
        ? CD.format(CD.t("list.of", "{n} of {total}"), {
            n: shownRows.length.toLocaleString(CD.lang),
            total: name.length.toLocaleString(CD.lang),
          })
        : totalText;
    paint();
  };
  onEvent(FILTER_EVENT, (query) => applyFilter(query || ""));
  // the sort extension reordered the arrays in place
  onEvent(SORT_EVENT, () => applyFilter(filterInput?.value.trim().toLowerCase() || ""));
}
