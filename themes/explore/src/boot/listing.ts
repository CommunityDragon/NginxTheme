// The listing nginx streams: its rows formatted as they arrive (watchRows) and the rest by
// CD.enhanceListing, dates and sizes in the UI language (CD.formatDate, CD.formatSize), long file
// names cut in the middle (CD.splitFileName).
import { $, doc, getStored, html, setStored } from "./dom";
import { pathname } from "./edition";
import { lang } from "./locale";
import { autoGrid, pageType, searchParams } from "./route";
import { format, t, tn } from "./text";

/** a folder over this many rows is windowed by the vlist extension, which formats its rows itself */
const BIG_LISTING = 3000;
const IMAGE_NAME = /\.(png|jpe?g|webp|gif|svg)$/i;
/** the folders whose all-images verdict is kept (cd.gv) */
const GRID_KEY = "cd.gv";
const GRID_MEMORY = 60;
/** nginx's date: "2026-Nov-18 07:24", in UTC */
const NGINX_DATE = /^(\d{4})-(\w{3})-(\d\d) (\d\d):(\d\d)$/;
const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
const MINUTE = 6e4;
const HOUR = 36e5;
const DAY = 864e5;
/** a long name keeps at least this many of its stem's last characters */
const KEPT_STEM_END = 6;

// listing rows, formatted in order while nginx streams them (watchRows) and the rest by
// CD.enhanceListing. Only a big listing's first BIG_LISTING rows are formatted here.
const listed = {
  /** rows done */
  rows: 0,
  /** folders among them */
  folders: 0,
  /** images among them */
  images: 0,
};

let rowObserver: MutationObserver | undefined;

// listing dates and sizes (CD.formatDate, CD.formatSize): formatters made once, on first use. One
// per row cost ~0.25 ms each, most of CD.enhanceListing's time on a 2k-row folder
let relativeFormat: Intl.RelativeTimeFormat | undefined;
let fullDateFormat: Intl.DateTimeFormat | undefined;
/** this year's day format, then other years' */
const dayFormats: Intl.DateTimeFormat[] = [];
let decimalSign: string | undefined;

/** formats rows as they arrive, all but the last (it may still be streaming), before the browser
 *  paints them: no raw nginx row ever shows. Started by CD.fillCrumbs; CD.enhanceListing stops
 *  it */
export function watchRows() {
  if (rowObserver || pageType !== "dir") {
    return;
  }
  rowObserver = new MutationObserver(formatArrivedRows);
  rowObserver.observe($("center"), { childList: true, subtree: true });
}

function formatArrivedRows() {
  const tbody = doc.querySelector("#list tbody") as HTMLTableSectionElement;
  if (tbody) {
    enhanceRows(tbody.rows, tbody.rows.length - 1);
  }
}

/** CD.enhanceListing: marks the rows, splits extensions and counts, then settles grid or list.
 *  Inline as the first thing in nginx-after.html. */
export function enhanceListing() {
  window.CD.observeTranslations?.();
  rowObserver?.disconnect();
  const tbody = doc.querySelector("#list tbody") as HTMLTableSectionElement | null;
  if (!tbody) {
    return;
  }
  const rowCount = tbody.rows.length;
  const isBig = rowCount > BIG_LISTING;
  enhanceRows(tbody.rows, rowCount);
  const hasUpRow = rowCount > 0 && tbody.rows[0].className === "up";
  const shownRowCount = hasUpRow ? rowCount - 1 : rowCount;
  window.CD.rowCount = shownRowCount;
  window.CD.isBigListing = isBig;
  if (isBig) {
    html.classList.add("big");
  }

  const fileCount = shownRowCount - listed.folders;
  // folders alone: phones show their dates in the one value column, not their (blank) sizes
  if (listed.folders > 0 && fileCount === 0) {
    html.classList.add("has-only-folders");
  }
  if (autoGrid) {
    settleGrid(fileCount);
  }
  fillCounter(fileCount);
  labelColumnHeads();
}

/** the all-images verdict is kept per folder (cd.gv, the last 60) so that boot starts the next
 *  visit as a grid, rather than switching after the list has painted */
function settleGrid(fileCount: number) {
  const gridFolders = (getStored(GRID_KEY) || "").split("\n");
  const wasGrid = gridFolders.includes(pathname);
  const isGrid = fileCount > 0 && listed.images === fileCount;
  if (isGrid) {
    html.classList.add("is-grid-view");
  } else if (wasGrid) {
    html.classList.remove("is-grid-view");
  }
  if (isGrid === wasGrid) {
    return;
  }
  const remembered = isGrid
    ? [pathname, ...gridFolders]
    : gridFolders.filter((folder) => folder !== pathname);
  setStored(GRID_KEY, remembered.slice(0, GRID_MEMORY).join("\n") || null);
}

/** "3 folders, 12 files" */
function fillCounter(fileCount: number) {
  const counter = $("cnt");
  if (!counter) {
    return;
  }
  const parts: string[] = [];
  if (listed.folders > 0) {
    parts.push(tn("list.nFolders", listed.folders, "{n} folder", "{n} folders"));
  }
  if (fileCount > 0) {
    parts.push(tn("list.nFiles", fileCount, "{n} file", "{n} files"));
  }
  if (parts.length === 2) {
    counter.textContent = format(t("list.both", "{a}, {b}"), { a: parts[0], b: parts[1] });
  } else {
    counter.textContent = parts[0] ?? "";
  }
}

/** column heads (nginx: label = ascending, arrow = descending; labels shown through CSS --t-*).
 *  The active column is marked and its label flips the order (the sort extension sorts in
 *  place). */
function labelColumnHeads() {
  const isDescending = searchParams.get("O") === "D";
  const sortedBy = `C=${searchParams.get("C") || "N"}`;
  doc.querySelectorAll<HTMLElement>("#list th").forEach((headCell, i) => {
    const [labelLink, arrowLink] = headCell.querySelectorAll("a");
    if (!arrowLink) {
      return;
    }

    const label = t(
      `fileExplorer.${["name", "size", "modified"][i]}`,
      ["Name", "Size", "Modified"][i],
    );
    labelLink.ariaLabel = label;
    labelLink.textContent = label;
    arrowLink.ariaHidden = "true";
    arrowLink.tabIndex = -1;

    if (!labelLink.search.includes(sortedBy)) {
      return;
    }
    headCell.ariaSort = isDescending ? "descending" : "ascending";
    headCell.className = isDescending ? "on is-descending" : "on";
    if (isDescending) {
      arrowLink.href = labelLink.href;
    } else {
      labelLink.href = arrowLink.href;
    }
  });
}

/** formats the rows not done yet, up to `end` (exclusive) */
function enhanceRows(rows: HTMLCollectionOf<HTMLTableRowElement>, end: number) {
  for (; listed.rows < end; listed.rows++) {
    enhanceRow(rows[listed.rows], listed.rows);
  }
}

/** marks one row (parent folder, folder), counts it, and formats its size, date and name */
function enhanceRow(row: HTMLTableRowElement, index: number) {
  const link = row.cells[0]?.firstElementChild as HTMLAnchorElement | null;
  if (!link) {
    return;
  }
  // a sorted listing (?C=M&O=A) carries its order into the folder links ("x/?C=M&O=A"):
  // tests read the path alone
  const href = (link.getAttribute("href") || "").split("?")[0];
  if (href === "../") {
    row.className = "up";
    // nginx's English text becomes the label too (copy, find in page); the shown one is CSS
    // (--t-up), and aria-label keeps that ::after out of the accessible name
    const label = t("list.parent", "Parent folder");
    link.ariaLabel = label;
    link.textContent = label;
    return;
  }
  const isDir = href.endsWith("/");
  if (isDir) {
    listed.folders += 1;
    row.className = "is-folder";
  } else if (IMAGE_NAME.test(href)) {
    listed.images += 1;
  }
  if (index > BIG_LISTING) {
    return;
  }

  formatCells(row);
  // fancyindex truncates long names in the text; the title attribute has the full one
  const name = link.title || link.textContent || "";
  if (isDir) {
    link.textContent = name.replace(/\/$/, "");
  } else {
    splitFileName(link, name);
  }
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

/** CD.formatDate: nginx's "2026-Nov-18 07:24" (UTC) as "3 hours ago" within a day, "25 Jul"
 *  this year, "11 Jan 2025" before that; with `full`, the date and time in UTC (titles) */
export function formatDate(text: string, full?: 1) {
  const match = NGINX_DATE.exec(text);
  if (!match) {
    return text;
  }
  const year = Number(match[1]);
  const month = MONTHS.indexOf(match[2]) / 3;
  const time = Date.UTC(year, month, Number(match[3]), Number(match[4]), Number(match[5]));
  if (full) {
    return fullDate(time);
  }
  const ago = Date.now() - time;
  if (ago >= 0 && ago < DAY) {
    return timeAgo(ago);
  }
  return dayDate(time, year);
}

/** the date and time in UTC; Intl places the zone ("UTC") where the language puts it */
function fullDate(time: number): string {
  fullDateFormat ??= new Intl.DateTimeFormat(dateLocale(), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
  return shortSeptember(fullDateFormat.format(time));
}

/** "3 hours ago", "12 minutes ago" (at least 1) */
function timeAgo(ago: number): string {
  relativeFormat ??= new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const hours = Math.floor(ago / HOUR);
  if (hours > 0) {
    return relativeFormat.format(-hours, "hour");
  }
  return relativeFormat.format(-Math.max(1, Math.floor(ago / MINUTE)), "minute");
}

/** "25 Jul" this year, "11 Jan 2025" before that: the day in UTC, as the title's */
function dayDate(time: number, year: number): string {
  const isOtherYear = year !== new Date().getUTCFullYear();
  const slot = isOtherYear ? 1 : 0;
  dayFormats[slot] ??= new Intl.DateTimeFormat(dateLocale(), {
    day: "numeric",
    month: "short",
    year: isOtherYear ? "numeric" : undefined,
    timeZone: "UTC",
  });
  return shortSeptember(dayFormats[slot].format(time));
}

/** "25 Jul" rather than the US "Jul 25" for English, in titles as in the column */
function dateLocale() {
  return lang === "en" ? "en-GB" : lang;
}

/** en-GB's September is "Sept", one letter longer than every other month */
function shortSeptember(date: string) {
  return date.replace(/\bSept\b(?!\.)/, "Sep");
}

/** CD.formatSize: nginx's size text ("602.3 KiB") in the UI language: its decimal sign, unit names
 *  from list.units */
export function formatSize(text: string) {
  const match = /^([\d.]+) (\w+)$/.exec(text);
  if (!match) {
    return text;
  }
  decimalSign ??= (1.5).toLocaleString(lang)[1];
  return `${match[1].replace(".", decimalSign)} ${t(`list.units.${match[2]}`, match[2])}`;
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
