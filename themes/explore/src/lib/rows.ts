// The listing as data, shared by the details, grid, sort and pins extensions (bundled into a small
// shared chunk).
// Rows come from nginx's table, or, once the vlist extension has emptied it (folders over 3000
// rows), from the arrays vlist keeps on its <tbody class=is-virtual> (`.cd`, see vlist/index.tsx).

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

type VlistBody = HTMLElement & {
  cd?: { href: string[]; name: string[]; size: string[]; date: string[] };
};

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

let cachedRows: Row[] | undefined;
function readRows(): Row[] {
  if (cachedRows) return cachedRows;
  const out: Row[] = [];
  const vlistBody = document.querySelector<VlistBody>("#list tbody.is-virtual");
  if (vlistBody?.cd) {
    const { href, size, date } = vlistBody.cd;
    for (let i = 0; i < href.length; i++) out.push(makeRow(href[i], size[i], date[i]));
  } else
    for (const row of document.querySelectorAll<HTMLTableRowElement>(
      "#list tbody:not(.is-virtual) tr",
    )) {
      const href = row.cells[0]?.firstElementChild?.getAttribute("href");
      if (!href || href.split("?")[0] === "../") continue;
      // CD.enhanceListing keeps nginx's own text in data-s / data-d when it shows a localized one
      const sizeCell = row.cells[1];
      const dateCell = row.cells[2];
      out.push(
        makeRow(
          href,
          sizeCell?.dataset.s || sizeCell?.textContent || "",
          dateCell?.dataset.d || dateCell?.textContent || "",
        ),
      );
    }
  cachedRows = out;
  return out;
}

/** The sort extension reordered the listing: apply the same permutation (new index -> old index) to
 * the rows in place, as the details extension holds them by identity, and update their links. */
export function orderRows(permutation: number[], link: (href: string) => string) {
  if (!cachedRows || cachedRows.length !== permutation.length) return;
  const previous = cachedRows.slice();
  for (let j = 0; j < permutation.length; j++) {
    const row = previous[permutation[j]];
    row.href = link(row.href);
    cachedRows[j] = row;
  }
}

/** rows once they can be read cheaply: on big folders (html.big) waits for the vlist extension
 *  to move them into arrays rather than walking thousands of table rows a second time */
export function readyRows(): Promise<Row[]> {
  const list = document.getElementById("list");
  if (!window.CD.isBigListing || !list || list.querySelector("tbody.is-virtual"))
    return Promise.resolve(readRows());
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (!list.querySelector("tbody.is-virtual")) return;
      observer.disconnect();
      resolve(readRows());
    });
    observer.observe(list, { childList: true, subtree: true });
  });
}

/** the toolbar filter's query, as core and vlist apply it */
const filterQuery = () =>
  (document.getElementById("filt") as HTMLInputElement | null)?.value.trim().toLowerCase() || "";

/** rows that pass the current filter */
export function shownRows(): Row[] {
  const query = filterQuery();
  return query ? readRows().filter((row) => row.name.toLowerCase().includes(query)) : readRows();
}

/** Top of the phone's details sheet (html.has-selection at <=860px) in viewport px, innerHeight
 *  without one.
 * Read for its full height when a picture or video is still loading into it. On iPhone Safari 26
 * the sheet runs on below innerHeight (details.css, html.edge), which its bottom offset gives. */
export function sheetTop(): number {
  const panel = document.getElementById("details");
  if (!panel || innerWidth > 860 || !document.documentElement.classList.contains("has-selection"))
    return innerHeight;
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
    for (const eventName of readerEvents) removeEventListener(eventName, stop, true);
    done?.();
  };
  const resizeObserver = new ResizeObserver(() => apply());
  const timer = setTimeout(stop, cap);
  for (const eventName of readerEvents)
    addEventListener(eventName, stop, { capture: true, passive: true });
  if (main) resizeObserver.observe(main);
  apply();
}

const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
/** nginx date text -> epoch ms (UTC), 0 when it doesn't parse */
export const timestamp = (dateText: string) => {
  const match = /^(\d{4})-(\w{3})-(\d\d) (\d\d):(\d\d)$/.exec(dateText);
  return match
    ? Date.UTC(+match[1], MONTHS.indexOf(match[2]) / 3, +match[3], +match[4], +match[5])
    : 0;
};

const UNITS = ["B", "KiB", "MiB", "GiB", "TiB"];
/** "115.0 KiB" -> bytes (approximate, as listed) */
export const bytesOf = (text: string) => {
  const match = /^([\d.]+)\s*([KMGT]?)i?B?$/i.exec(text);
  return match
    ? +match[1] *
        1024 **
          Math.max(
            0,
            UNITS.findIndex((unit) => unit[0] === (match[2] || "B").toUpperCase()),
          )
    : 0;
};
/** bytes -> "11.9 MiB", the listing's own style */
export const sizeText = (byteCount: number) => {
  let i = 0;
  while (byteCount >= 1024 && i < UNITS.length - 1) {
    byteCount /= 1024;
    i++;
  }
  return i ? `${byteCount.toFixed(1)} ${UNITS[i]}` : `${byteCount} B`;
};

/** a file's kind by its extension: image, audio, video, text, bin, font, or "" */
export const kindOf = (name: string) => {
  const extension = /\.(\w+)$/.exec(name.toLowerCase())?.[1] || "";
  return /^(png|jpe?g|webp|gif|svg|avif)$/.test(extension)
    ? "image"
    : /^(ogg|mp3|wav|opus)$/.test(extension)
      ? "audio"
      : /^(webm|mp4)$/.test(extension)
        ? "video"
        : /^(json|txt|js|css|html?|xml|csv|md|ya?ml|ini|cfg|lua|py|log|stringtable)$/.test(
              extension,
            )
          ? "text"
          : extension === "bin"
            ? "bin"
            : /^(ttf|otf|woff2?)$/.test(extension)
              ? "font"
              : "";
};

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
export const iconOf = (name: string) => KIND_ICONS[kindOf(name)] || "file";
