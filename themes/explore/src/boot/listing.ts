// The listing nginx streams: its rows formatted as they arrive (watchRows) and the rest by
// CD.enhanceListing, dates and sizes in the UI language (CD.formatDate, CD.formatSize), long file
// names cut in the middle (CD.splitFileName).
import { $, doc, getStored, html, setStored } from "./dom";
import { lang } from "./locale";
import { autoGrid, pageType, pathname, searchParams } from "./route";
import { format, t, tn } from "./text";

const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
// listing dates and sizes (CD.formatDate, CD.formatSize): formatters made once, on first use. One
// per row cost ~0.25 ms each, most of CD.enhanceListing's time on a 2k-row folder
let relativeFormat: Intl.RelativeTimeFormat | undefined;
let fullDateFormat: Intl.DateTimeFormat | undefined;
const dayFormats: Intl.DateTimeFormat[] = [];
let decimalSign = "";

/** CD.splitFileName: fills the link with the name, a long one cut in the middle of the stem. The
 *  head gives way (its ellipsis); the stem's last characters (a closing number, else 6) and the
 *  extension stay, so foo_v1.png and foo_v2.png, foo.bin and foo.bin.json still differ. The vlist
 *  extension names its rows with it too. */
export const splitFileName = (link: HTMLElement, name: string) => {
  const dot = name.lastIndexOf(".");
  if (dot < 1) {
    link.textContent = name;
    return;
  }
  const stem = name.slice(0, dot);
  const headEnd = Math.max(
    0,
    dot - Math.max(6, (/\d{0,8}$/.exec(stem) as RegExpExecArray)[0].length),
  );
  const span = (className: string, text: string) => {
    const el = doc.createElement("span");
    el.className = className;
    el.textContent = text;
    return el;
  };
  link.replaceChildren(
    span("file-name__base", stem.slice(0, headEnd)),
    span("file-name__tail", stem.slice(headEnd)),
    span("file-name__extension", name.slice(dot)),
  );
};
// listing rows, formatted in order while nginx streams them (rowObserver, started by
// CD.fillCrumbs) and the rest by CD.enhanceListing: enhancedRows rows done, dirCount / imageCount
// among them. A folder over 3000 rows is windowed by the vlist extension, which formats its rows
// itself; only its first 3000 are done here.
let enhancedRows = 0;
let dirCount = 0;
let imageCount = 0;
let rowObserver: MutationObserver | undefined;
const enhanceRows = (rows: HTMLCollectionOf<HTMLTableRowElement>, end: number) => {
  for (; enhancedRows < end; enhancedRows++) {
    const row = rows[enhancedRows];
    const link = row.cells[0]?.firstElementChild as HTMLAnchorElement | null;
    if (!link) continue;
    // a sorted listing (?C=M&O=A) carries its order into the folder links ("x/?C=M&O=A"):
    // tests read the path alone
    const href = (link.getAttribute("href") || "").split("?")[0];
    if (href === "../") {
      row.className = "up";
      // nginx's English text becomes the label too (copy, find in page); the shown one is CSS
      // (--t-up), and aria-label keeps that ::after out of the accessible name
      link.textContent = link.ariaLabel = t("list.parent", "Parent folder");
      continue;
    }
    const isDir = href.endsWith("/");
    if (isDir) {
      dirCount++;
      row.className = "is-folder";
    } else if (/\.(png|jpe?g|webp|gif|svg)$/i.test(href)) imageCount++;
    if (enhancedRows > 3000) continue;
    // nginx's own size and date text stay in data-s / data-d (lib/rows.ts reads them)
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
    // fancyindex truncates long names in the text; the title attribute has the full one
    const name = link.title || link.textContent || "";
    if (isDir) link.textContent = name.replace(/\/$/, "");
    else splitFileName(link, name);
  }
};
/** formats rows as they arrive, all but the last (it may still be streaming), before the browser
 *  paints them: no raw nginx row ever shows. Started by CD.fillCrumbs; CD.enhanceListing stops
 *  it */
export const watchRows = () => {
  if (!rowObserver && pageType === "dir") {
    rowObserver = new MutationObserver(() => {
      const tbody = doc.querySelector("#list tbody") as HTMLTableSectionElement;
      if (tbody) enhanceRows(tbody.rows, tbody.rows.length - 1);
    });
    rowObserver.observe($("center"), { childList: true, subtree: true });
  }
};

/** CD.formatDate: nginx's "2026-Nov-18 07:24" (UTC) as "3 hours ago" within a day, "25 Jul"
 *  this year, "11 Jan 2025" before that; with `full`, the date and time in UTC (titles) */
export const formatDate = (text: string, full?: 1) => {
  const match = /^(\d{4})-(\w{3})-(\d\d) (\d\d):(\d\d)$/.exec(text);
  if (!match) return text;
  const time = Date.UTC(+match[1], MONTHS.indexOf(match[2]) / 3, +match[3], +match[4], +match[5]);
  // "25 Jul" rather than the US "Jul 25" for English, in titles as in the column
  const locale = lang === "en" ? "en-GB" : lang;
  // Intl places the zone ("UTC") where the language puts it
  if (full) {
    fullDateFormat ||= new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
      timeZoneName: "short",
    });
    return fullDateFormat.format(time).replace(/\bSept\b(?!\.)/, "Sep");
  }
  const ago = Date.now() - time;
  if (ago >= 0 && ago < 864e5) {
    const hours = Math.floor(ago / 36e5);
    relativeFormat ||= new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
    return relativeFormat.format(
      hours ? -hours : -Math.max(1, Math.floor(ago / 6e4)),
      hours ? "hour" : "minute",
    );
  }
  const withYear = +(+match[1] !== new Date().getUTCFullYear());
  // the day in UTC, as the title's
  dayFormats[withYear] ||= new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  });
  // en-GB's September is "Sept", one letter longer than every other month
  return dayFormats[withYear].format(time).replace(/\bSept\b(?!\.)/, "Sep");
};

/** CD.formatSize: nginx's size text ("602.3 KiB") in the UI language: its decimal sign, unit names
 *  from list.units */
export const formatSize = (text: string) => {
  const match = /^([\d.]+) (\w+)$/.exec(text);
  if (!match) return text;
  decimalSign ||= (1.5).toLocaleString(lang)[1];
  return `${match[1].replace(".", decimalSign)} ${t(`list.units.${match[2]}`, match[2])}`;
};

/** CD.enhanceListing: marks the rows, splits extensions and counts, then settles grid or list.
 *  Inline as the first thing in nginx-after.html. */
export const enhanceListing = () => {
  window.CD.observeTranslations?.();
  rowObserver?.disconnect();
  const tbody = doc.querySelector("#list tbody") as HTMLTableSectionElement | null;
  if (!tbody) return;
  const rows = tbody.rows;
  const rowCount = rows.length;
  const isBig = rowCount > 3000;
  enhanceRows(rows, rowCount);
  const upRowCount = rowCount && rows[0].className === "up" ? 1 : 0;
  const shownRowCount = rowCount - upRowCount;
  window.CD.rowCount = shownRowCount;
  window.CD.isBigListing = isBig;
  if (isBig) html.classList.add("big");
  const fileCount = shownRowCount - dirCount;
  // folders alone: phones show their dates in the one value column, not their (blank) sizes
  if (dirCount && !fileCount) html.classList.add("has-only-folders");
  // the all-images verdict is kept per folder (cd.gv, the last 60) so that boot starts the next
  // visit as a grid, rather than switching after the list has painted
  if (autoGrid) {
    const gridFolders = (getStored("cd.gv") || "").split("\n");
    const wasGrid = gridFolders.includes(pathname);
    const isGrid = !!fileCount && imageCount === fileCount;
    if (isGrid) html.classList.add("is-grid-view");
    else if (wasGrid) html.classList.remove("is-grid-view");
    if (isGrid !== wasGrid)
      setStored(
        "cd.gv",
        (isGrid ? [pathname, ...gridFolders] : gridFolders.filter((folder) => folder !== pathname))
          .slice(0, 60)
          .join("\n") || null,
      );
  }
  const counter = $("cnt");
  if (counter) {
    const parts = [
      dirCount && tn("list.nFolders", dirCount, "{n} folder", "{n} folders"),
      fileCount && tn("list.nFiles", fileCount, "{n} file", "{n} files"),
    ].filter(Boolean);
    counter.textContent = parts[1]
      ? format(t("list.both", "{a}, {b}"), { a: parts[0], b: parts[1] })
      : parts[0] || "";
  }
  // column heads (nginx: label = ascending, arrow = descending; labels shown through CSS --t-*).
  // The active column is marked and its label flips the order (the sort extension sorts in place).
  const descending = searchParams.get("O") === "D";
  doc.querySelectorAll<HTMLElement>("#list th").forEach((headCell, i) => {
    const [labelLink, arrowLink] = headCell.querySelectorAll("a");
    if (!arrowLink) return;
    labelLink.textContent = labelLink.ariaLabel = t(
      `fileExplorer.${["name", "size", "modified"][i]}`,
      ["Name", "Size", "Modified"][i],
    );
    arrowLink.ariaHidden = "true";
    arrowLink.tabIndex = -1;
    if (labelLink.search.includes(`C=${searchParams.get("C") || "N"}`)) {
      headCell.ariaSort = descending ? "descending" : "ascending";
      headCell.className = descending ? "on is-descending" : "on";
      if (descending) arrowLink.href = labelLink.href;
      else labelLink.href = arrowLink.href;
    }
  });
};
