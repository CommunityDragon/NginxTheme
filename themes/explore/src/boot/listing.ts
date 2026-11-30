// The listing nginx streams: its rows formatted as they arrive (watchRows) and the rest by CD.enhanceListing,
// dates and sizes in the UI language (CD.formatDate, CD.formatSize), long file names cut in the middle (CD.splitFileName).
import { CD } from "./cd";
import { $, d, get, h, set } from "./dom";
import { lang } from "./locale";
import { ag, pathname, pt, Q } from "./route";
import { f, t, tn } from "./text";

const MON = "JanFebMarAprMayJunJulAugSepOctNovDec";
// listing dates and sizes (CD.formatDate, CD.formatSize): formatters made once, on first use. One per row cost
// ~0.25 ms each, most of CD.enhanceListing's time on a 2k-row folder
let rtf: Intl.RelativeTimeFormat | undefined;
let DF: Intl.DateTimeFormat | undefined;
const DS: Intl.DateTimeFormat[] = [];
let dec = "";

// a file name: a long one is cut in the middle of the stem. The head gives way (its ellipsis); the
// stem's last characters (a closing number, else 6) and the extension stay, so foo_v1.png and
// foo_v2.png, foo.bin and foo.bin.json still differ. The vlist extension names its rows with it too.
export const nm = (a: HTMLElement, n: string) => {
  const x = n.lastIndexOf(".");
  if (x < 1) {
    a.textContent = n;
    return;
  }
  const s = n.slice(0, x);
  const k = Math.max(0, x - Math.max(6, (/\d{0,8}$/.exec(s) as RegExpExecArray)[0].length));
  const sp = (c: string, t: string) => {
    const e = d.createElement("span");
    e.className = c;
    e.textContent = t;
    return e;
  };
  a.replaceChildren(sp("b", s.slice(0, k)), sp("t", s.slice(k)), sp("x", n.slice(x)));
};
// listing rows, formatted in order while nginx streams them (lo, started by CD.fillCrumbs) and the rest by
// CD.enhanceListing: ek rows done, dirs and image files among them. A folder over 3000 rows is windowed by the
// vlist extension, which formats its rows itself; only its first 3000 are done here.
let enhancedRows = 0;
let dirs = 0;
let imgs = 0;
let lo: MutationObserver | undefined;
const er = (rows: HTMLCollectionOf<HTMLTableRowElement>, end: number) => {
  for (; enhancedRows < end; enhancedRows++) {
    const r = rows[enhancedRows];
    const a = r.cells[0]?.firstElementChild as HTMLAnchorElement | null;
    if (!a) continue;
    // a sorted listing (?C=M&O=A) carries its order into the folder links ("x/?C=M&O=A"):
    // tests read the path alone
    const href = (a.getAttribute("href") || "").split("?")[0];
    if (href === "../") {
      r.className = "up";
      // nginx's English text becomes the label too (copy, find in page); the shown one is CSS
      // (--t-up), and aria-label keeps that ::after out of the accessible name
      a.textContent = a.ariaLabel = t("list.parent", "Parent folder");
      continue;
    }
    const dir = href.endsWith("/");
    if (dir) {
      dirs++;
      r.className = "d";
    } else if (/\.(png|jpe?g|webp|gif|svg)$/i.test(href)) imgs++;
    if (enhancedRows > 3000) continue;
    // nginx's own size and date text stay in data-s / data-d (lib/rows.ts reads them)
    const sc = r.cells[1];
    if (sc && lang !== "en") {
      sc.dataset.s = sc.textContent || "";
      sc.textContent = CD.formatSize(sc.dataset.s);
    }
    const dc = r.cells[2];
    if (dc) {
      const v = dc.textContent || "";
      dc.dataset.d = v;
      dc.title = CD.formatDate(v, 1);
      dc.textContent = CD.formatDate(v);
    }
    // fancyindex truncates long names in the text; the title attribute has the full one
    const name = a.title || a.textContent || "";
    if (dir) a.textContent = name.replace(/\/$/, "");
    else nm(a, name);
  }
};
// rows are formatted as they arrive, all but the last (it may still be streaming), before the
// browser paints them: no raw nginx row ever shows. CD.enhanceListing stops this. Started by CD.fillCrumbs.
export const watchRows = () => {
  if (!lo && pt === "dir") {
    lo = new MutationObserver(() => {
      const tb = d.querySelector("#list tbody") as HTMLTableSectionElement;
      if (tb) er(tb.rows, tb.rows.length - 1);
    });
    lo.observe($("center"), { childList: true, subtree: true });
  }
};

// nginx dates are "2026-Nov-18 07:24" in UTC. Shown as "3 hours ago" within a day,
// "25 Jul" this year, "11 Jan 2025" before that; with `full`, the date and time in UTC (titles).
export const dt = (s: string, full?: 1) => {
  const m = /^(\d{4})-(\w{3})-(\d\d) (\d\d):(\d\d)$/.exec(s);
  if (!m) return s;
  const ts = Date.UTC(+m[1], MON.indexOf(m[2]) / 3, +m[3], +m[4], +m[5]);
  // "25 Jul" rather than the US "Jul 25" for English, in titles as in the column
  const gb = lang === "en" ? "en-GB" : lang;
  // Intl places the zone ("UTC") where the language puts it
  if (full) {
    DF ||= new Intl.DateTimeFormat(gb, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
      timeZoneName: "short",
    });
    return DF.format(ts).replace(/\bSept\b(?!\.)/, "Sep");
  }
  const ago = Date.now() - ts;
  if (ago >= 0 && ago < 864e5) {
    const hrs = Math.floor(ago / 36e5);
    rtf ||= new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
    return rtf.format(hrs ? -hrs : -Math.max(1, Math.floor(ago / 6e4)), hrs ? "hour" : "minute");
  }
  const y = +(+m[1] !== new Date().getUTCFullYear());
  // the day in UTC, as the title's
  DS[y] ||= new Intl.DateTimeFormat(gb, {
    day: "numeric",
    month: "short",
    year: y ? "numeric" : undefined,
    timeZone: "UTC",
  });
  // en-GB's September is "Sept", one letter longer than every other month
  return DS[y].format(ts).replace(/\bSept\b(?!\.)/, "Sep");
};

// nginx's size text ("602.3 KiB") in the UI language: its decimal sign, unit names from list.units
export const sz = (s: string) => {
  const m = /^([\d.]+) (\w+)$/.exec(s);
  if (!m) return s;
  dec ||= (1.5).toLocaleString(lang)[1];
  return `${m[1].replace(".", dec)} ${t(`list.units.${m[2]}`, m[2])}`;
};

// mark rows, split extensions, count. Inline as the first thing in nginx-after.html.
export const e = () => {
  CD.observeTranslations?.();
  lo?.disconnect();
  const tb = d.querySelector("#list tbody") as HTMLTableSectionElement | null;
  if (!tb) return;
  const rows = tb.rows;
  const n = rows.length;
  const big = n > 3000;
  er(rows, n);
  const up = n && rows[0].className === "up" ? 1 : 0;
  CD.rowCount = n - up;
  CD.isBigListing = big;
  if (big) h.classList.add("big");
  const files = CD.rowCount - dirs;
  // folders alone: phones show their dates in the one value column, not their (blank) sizes
  if (dirs && !files) h.classList.add("od");
  // the all-images verdict is kept per folder (cd.gv, the last 60) so that boot starts the next
  // visit as a grid, rather than switching after the list has painted
  if (ag) {
    const k = (get("cd.gv") || "").split("\n");
    const was = k.includes(pathname);
    const g = !!files && imgs === files;
    if (g) h.classList.add("gv");
    else if (was) h.classList.remove("gv");
    if (g !== was)
      set(
        "cd.gv",
        (g ? [pathname, ...k] : k.filter((x) => x !== pathname)).slice(0, 60).join("\n") || null,
      );
  }
  const c = $("cnt");
  if (c) {
    const p = [
      dirs && tn("list.nFolders", dirs, "{n} folder", "{n} folders"),
      files && tn("list.nFiles", files, "{n} file", "{n} files"),
    ].filter(Boolean);
    c.textContent = p[1] ? f(t("list.both", "{a}, {b}"), { a: p[0], b: p[1] }) : p[0] || "";
  }
  // column heads (nginx: label = ascending, arrow = descending; labels shown through CSS --t-*).
  // The active column is marked and its label flips the order (the sort extension sorts in place).
  const so = Q.get("O") === "D";
  d.querySelectorAll<HTMLElement>("#list th").forEach((th, i) => {
    const [a, b] = th.querySelectorAll("a");
    if (!b) return;
    a.textContent = a.ariaLabel = t(
      `fileExplorer.${["name", "size", "modified"][i]}`,
      ["Name", "Size", "Modified"][i],
    );
    b.ariaHidden = "true";
    b.tabIndex = -1;
    if (a.search.includes(`C=${Q.get("C") || "N"}`)) {
      th.ariaSort = so ? "descending" : "ascending";
      th.className = so ? "on dsc" : "on";
      if (so) b.href = a.href;
      else a.href = b.href;
    }
  });
};
