// The listing as data, shared by the details, grid and sort extensions (bundled into a small
// shared chunk).
// Rows come from nginx's table, or, on a big listing (folders over 3000 rows) whose table the vlist
// extension empties, from the arrays vlist provides as the list:rows service.
import type { PublicExt } from "../api";
import { LIST_ROWS } from "./events.ts";

/** one listing row */
export interface Row {
  /** href as nginx wrote it (relative, URL-encoded); folders end in "/", or in "/?C=M&O=A" on a
   * sorted listing (nginx carries the order into the folder) */
  href: string;
  /** decoded name, no trailing slash */
  name: string;
  /** size text from the listing, as nginx wrote it ("115.0 KiB", "-" for folders);
   *  CD.formatSize shows it */
  size: string;
  /** nginx date text, "2026-Nov-18 07:24" (UTC) */
  date: string;
  dir: boolean;
}

/** the rows vlist took over from a big listing's table, one array per field, in the listing's
 *  order (the sort extension reorders them in place); the list:rows service's value */
export interface ListRows {
  href: string[];
  name: string[];
  size: string[];
  date: string[];
}

/** decodeURIComponent that keeps a malformed escape as it is */
export const decodeSafely = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

const makeRow = (href: string, size: string, date: string): Row => {
  const path = href.split("?")[0];
  return {
    href,
    name: decodeSafely(path).replace(/\/$/, ""),
    size: size.trim(),
    date: date.trim(),
    dir: path.endsWith("/"),
  };
};

/** the rows once read (readyRows): the listing does not change under a page */
let cachedRows: Row[] | undefined;

function readRows(): Row[] {
  cachedRows ??= tableRows();
  return cachedRows;
}

/** the rows from the arrays vlist keeps */
function vlistRows({ href, size, date }: ListRows): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < href.length; i++) {
    rows.push(makeRow(href[i], size[i], date[i]));
  }
  return rows;
}

/** the rows from nginx's table, without the parent folder's */
function tableRows(): Row[] {
  const rows: Row[] = [];
  for (const row of document.querySelectorAll<HTMLTableRowElement>(
    "#list tbody:not(.is-virtual) tr",
  )) {
    const href = row.cells[0]?.firstElementChild?.getAttribute("href");
    if (!href || href.split("?")[0] === "../") {
      continue;
    }
    // CD.enhanceListing keeps nginx's own text in data-s / data-d when it shows a localized one
    const sizeCell = row.cells[1];
    const dateCell = row.cells[2];
    rows.push(
      makeRow(
        href,
        sizeCell?.dataset.s || sizeCell?.textContent || "",
        dateCell?.dataset.d || dateCell?.textContent || "",
      ),
    );
  }
  return rows;
}

/** The sort extension reordered the listing: apply the same permutation (new index -> old index) to
 * the rows in place, as the details extension holds them by identity, and update their links. */
export function orderRows(permutation: number[], link: (href: string) => string) {
  if (cachedRows === undefined || cachedRows.length !== permutation.length) {
    return;
  }
  const previous = cachedRows.slice();
  for (let j = 0; j < permutation.length; j++) {
    const row = previous[permutation[j]];
    row.href = link(row.href);
    cachedRows[j] = row;
  }
}

/** the listing's rows: on a big listing (html.big) the vlist extension's (it empties the table),
 *  else the table's */
export async function readyRows(ext: Pick<PublicExt, "use">): Promise<Row[]> {
  if (cachedRows === undefined && window.CD.isBigListing) {
    const [lists] = await ext.use(LIST_ROWS);
    cachedRows ??= lists ? vlistRows(lists) : undefined;
  }
  return readRows();
}

/** rows that pass the current filter */
export function shownRows(): Row[] {
  const query = filterQuery();
  if (query === "") {
    return readRows();
  }
  return readRows().filter((row) => row.name.toLowerCase().includes(query));
}

/** the toolbar filter's query, as core and vlist apply it */
function filterQuery() {
  const filter = document.getElementById("filt") as HTMLInputElement | null;
  return filter?.value.trim().toLowerCase() ?? "";
}

/** the widest viewport that shows the details as a sheet (details.css) */
const PHONE_WIDTH = 860;

/** Top of the phone's details sheet (html.has-selection at <=860px) in viewport px, innerHeight
 *  without one.
 * Read for its full height when a picture or video is still loading into it. On iPhone Safari 26
 * the sheet runs on below innerHeight (details.css, html.edge), which its bottom offset gives. */
export function sheetTop(): number {
  const panel = document.getElementById("details");
  const hasSheet =
    panel !== null &&
    innerWidth <= PHONE_WIDTH &&
    document.documentElement.classList.contains("has-selection");
  if (!hasSheet) {
    return innerHeight;
  }
  const style = getComputedStyle(panel);
  const height = panel.querySelector(".file-preview :is(img,video)")
    ? Math.max(panel.offsetHeight, parseFloat(style.maxHeight) || 0)
    : panel.offsetHeight;
  return innerHeight - (parseFloat(style.bottom) || 0) - height;
}

/** Runs apply now and again each time the page grows, until the reader takes over (a touch, a
 *  click, the wheel, a key) or `cap` ms have passed; then done(). A place found on load drifts
 *  while the extensions still build (the champion picker over a folder, vlist's body, the grid)
 *  and Safari has no scroll anchoring to hold it, so a #f= link or a Back keeps putting it right
 *  meanwhile. apply runs between layout and paint (ResizeObserver), so the drift never shows. */
export function settle(apply: () => void, done?: () => void, cap = 6000) {
  const main = document.getElementById("main");
  const readerEvents = ["pointerdown", "touchstart", "wheel", "keydown"];
  const stop = () => {
    resizeObserver.disconnect();
    clearTimeout(timer);
    for (const eventName of readerEvents) {
      removeEventListener(eventName, stop, true);
    }
    done?.();
  };
  const resizeObserver = new ResizeObserver(() => apply());
  const timer = setTimeout(stop, cap);
  for (const eventName of readerEvents) {
    addEventListener(eventName, stop, { capture: true, passive: true });
  }
  if (main) {
    resizeObserver.observe(main);
  }
  apply();
}

const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
/** each month's name is three letters long in MONTHS */
const MONTH_LENGTH = 3;

/** nginx date text -> epoch ms (UTC), 0 when it doesn't parse */
export function timestamp(dateText: string) {
  const match = /^(\d{4})-(\w{3})-(\d\d) (\d\d):(\d\d)$/.exec(dateText);
  if (match === null) {
    return 0;
  }
  const [, year, month, day, hour, minute] = match;
  return Date.UTC(
    Number(year),
    MONTHS.indexOf(month) / MONTH_LENGTH,
    Number(day),
    Number(hour),
    Number(minute),
  );
}

const UNITS = ["B", "KiB", "MiB", "GiB", "TiB"];
const BYTES_PER_UNIT = 1024;

/** "115.0 KiB" -> bytes (approximate, as listed) */
export function bytesOf(text: string) {
  const match = /^([\d.]+)\s*([KMGT]?)i?B?$/i.exec(text);
  if (match === null) {
    return 0;
  }
  const unitLetter = (match[2] || "B").toUpperCase();
  const unit = Math.max(
    0,
    UNITS.findIndex((name) => name[0] === unitLetter),
  );
  return Number(match[1]) * BYTES_PER_UNIT ** unit;
}

/** bytes -> "11.9 MiB", the listing's own style */
export function sizeText(byteCount: number) {
  let size = byteCount;
  let unit = 0;
  while (size >= BYTES_PER_UNIT && unit < UNITS.length - 1) {
    size /= BYTES_PER_UNIT;
    unit++;
  }
  return unit > 0 ? `${size.toFixed(1)} ${UNITS[unit]}` : `${size} B`;
}

/** each kind and the extensions that have it; the first that matches counts */
const KINDS = [
  ["image", /^(png|jpe?g|webp|gif|svg|avif)$/],
  ["audio", /^(ogg|mp3|wav|opus|binka)$/],
  ["video", /^(webm|mp4)$/],
  ["text", /^(json|txt|js|css|html?|xml|csv|md|ya?ml|ini|cfg|lua|py|log|stringtable)$/],
  ["bin", /^bin$/],
  ["font", /^(ttf|otf|woff2?)$/],
] as const;

/** a file's kind by its extension: image, audio, video, text, bin, font, or "" */
export function kindOf(name: string) {
  const extension = /\.(\w+)$/.exec(name.toLowerCase())?.[1] ?? "";
  return KINDS.find(([, extensions]) => extensions.test(extension))?.[0] ?? "";
}

/** the file that a browser plays for a sound: it cannot play a .binka, but some have an .ogg of the same name
 *  beside them in the folder's rows */
export function playableOf<T extends { name: string }>(sound: T, rows: T[]): T | undefined {
  const name = sound.name.replace(/\.binka$/i, ".ogg");
  return name === sound.name ? sound : rows.find((row) => row.name === name);
}

// the listing's mask icons (main.css --i-*) by kind
const KIND_ICONS: Record<string, string> = {
  image: "image",
  audio: "audio",
  video: "video",
  font: "font",
  bin: "bin",
  text: "json",
};

/** a file's icon name in the listing's set */
export function iconOf(name: string) {
  return KIND_ICONS[kindOf(name)] ?? "file";
}
