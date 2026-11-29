// The listing as data, shared by the details, grid, sort and pins extensions (bundled into a small
// shared chunk).
// Rows come from nginx's table, or, once the vlist extension has emptied it (folders over 3000 rows),
// from the arrays vlist keeps on its <tbody class=vl> (`.cd`, see vlist/index.tsx).
export interface Row {
  /** href as nginx wrote it (relative, URL-encoded); folders end in "/", or in "/?C=M&O=A" on a
   * sorted listing (nginx carries the order into the folder) */
  h: string;
  /** decoded name, no trailing slash */
  n: string;
  /** size text from the listing, as nginx wrote it ("115.0 KiB", "-" for folders); CD.sz shows it */
  s: string;
  /** nginx date text, "2026-Nov-18 07:24" (UTC) */
  d: string;
  dir: boolean;
}

type VL = HTMLElement & {
  cd?: { href: string[]; name: string[]; size: string[]; date: string[] };
};

/** decodeURIComponent that keeps a malformed escape as it is */
export const dec = (h: string) => {
  try {
    return decodeURIComponent(h);
  } catch {
    return h;
  }
};
const mk = (h: string, s: string, d: string): Row => {
  const p = h.split("?")[0];
  return {
    h,
    n: dec(p).replace(/\/$/, ""),
    s: s.trim(),
    d: d.trim(),
    dir: p.endsWith("/"),
  };
};

let memo: Row[] | undefined;
function rows(): Row[] {
  if (memo) return memo;
  const out: Row[] = [];
  const vl = document.querySelector<VL>("#list tbody.vl");
  if (vl?.cd) {
    const { href, size, date } = vl.cd;
    for (let i = 0; i < href.length; i++)
      out.push(mk(href[i], size[i], date[i]));
  } else
    for (const r of document.querySelectorAll<HTMLTableRowElement>(
      "#list tbody:not(.vl) tr",
    )) {
      const h = r.cells[0]?.firstElementChild?.getAttribute("href");
      if (!h || h.split("?")[0] === "../") continue;
      // CD.e keeps nginx's own text in data-s / data-d when it shows a localized one
      const sc = r.cells[1];
      const dc = r.cells[2];
      out.push(
        mk(
          h,
          sc?.dataset.s || sc?.textContent || "",
          dc?.dataset.d || dc?.textContent || "",
        ),
      );
    }
  memo = out;
  return out;
}

/** The sort extension reordered the listing: apply the same permutation (new index -> old index) to
 * the rows in place, as the details extension holds them by identity, and update their links. */
export function order(perm: number[], link: (h: string) => string) {
  if (!memo || memo.length !== perm.length) return;
  const o = memo.slice();
  for (let j = 0; j < perm.length; j++) {
    const r = o[perm[j]];
    r.h = link(r.h);
    memo[j] = r;
  }
}

/**
 * rows once they can be read cheaply: on big folders (html.big) wait for the vlist extension to move
 * them into arrays rather than walking thousands of table rows a second time
 */
export function ready(): Promise<Row[]> {
  const list = document.getElementById("list");
  if (!window.CD.big || !list || list.querySelector("tbody.vl"))
    return Promise.resolve(rows());
  return new Promise((res) => {
    const mo = new MutationObserver(() => {
      if (!list.querySelector("tbody.vl")) return;
      mo.disconnect();
      res(rows());
    });
    mo.observe(list, { childList: true, subtree: true });
  });
}

/** the toolbar filter's query, as core and vlist apply it */
const query = () =>
  (document.getElementById("filt") as HTMLInputElement | null)?.value
    .trim()
    .toLowerCase() || "";

/** rows that pass the current filter */
export function shown(): Row[] {
  const q = query();
  return q ? rows().filter((r) => r.n.toLowerCase().includes(q)) : rows();
}

/** Top of the phone's details sheet (html.sel at <=860px) in viewport px, innerHeight without one.
 * Read for its full height when a picture or video is still loading into it. On iPhone Safari 26
 * the sheet runs on below innerHeight (details.css, html.edge), which its bottom offset gives. */
export function sheetTop(): number {
  const p = document.getElementById("details");
  if (
    !p ||
    innerWidth > 860 ||
    !document.documentElement.classList.contains("sel")
  )
    return innerHeight;
  const cs = getComputedStyle(p);
  const ht = p.querySelector(".pv :is(img,video)")
    ? Math.max(p.offsetHeight, parseFloat(cs.maxHeight) || 0)
    : p.offsetHeight;
  return innerHeight - (parseFloat(cs.bottom) || 0) - ht;
}

/** Runs f now and again each time the page grows, until the reader takes over (a touch, a click,
 * the wheel, a key) or `cap` ms have passed; then done(). A place found on load drifts while the
 * extensions still build (the champion picker over a folder, vlist's body, the grid) and Safari has
 * no scroll anchoring to hold it, so a #f= link or a Back keeps putting it right meanwhile. f runs
 * between layout and paint (ResizeObserver), so the drift never shows. */
export function settle(f: () => void, done?: () => void, cap = 6000) {
  const m = document.getElementById("main");
  const EV = ["pointerdown", "touchstart", "wheel", "keydown"];
  const end = () => {
    ro.disconnect();
    clearTimeout(tm);
    for (const e of EV) removeEventListener(e, end, true);
    done?.();
  };
  const ro = new ResizeObserver(() => f());
  const tm = setTimeout(end, cap);
  for (const e of EV)
    addEventListener(e, end, { capture: true, passive: true });
  if (m) ro.observe(m);
  f();
}

const MON = "JanFebMarAprMayJunJulAugSepOctNovDec";
/** nginx date text -> epoch ms (UTC), 0 when it doesn't parse */
export const ts = (s: string) => {
  const m = /^(\d{4})-(\w{3})-(\d\d) (\d\d):(\d\d)$/.exec(s);
  return m ? Date.UTC(+m[1], MON.indexOf(m[2]) / 3, +m[3], +m[4], +m[5]) : 0;
};

const U = ["B", "KiB", "MiB", "GiB", "TiB"];
/** "115.0 KiB" -> bytes (approximate, as listed) */
export const bytes = (s: string) => {
  const m = /^([\d.]+)\s*([KMGT]?)i?B?$/i.exec(s);
  return m
    ? +m[1] *
        1024 **
          Math.max(
            0,
            U.findIndex((u) => u[0] === (m[2] || "B").toUpperCase()),
          )
    : 0;
};
/** bytes -> "11.9 MiB", the listing's own style */
export const size = (b: number) => {
  let i = 0;
  while (b >= 1024 && i < U.length - 1) {
    b /= 1024;
    i++;
  }
  return i ? `${b.toFixed(1)} ${U[i]}` : `${b} B`;
};

export const kind = (n: string) => {
  const x = /\.(\w+)$/.exec(n.toLowerCase())?.[1] || "";
  return /^(png|jpe?g|webp|gif|svg|avif)$/.test(x)
    ? "image"
    : /^(ogg|mp3|wav|opus)$/.test(x)
      ? "audio"
      : /^(webm|mp4)$/.test(x)
        ? "video"
        : /^(json|txt|js|css|html?|xml|csv|md|ya?ml|ini|cfg|lua|py|log|stringtable)$/.test(
              x,
            )
          ? "text"
          : x === "bin"
            ? "bin"
            : /^(ttf|otf|woff2?)$/.test(x)
              ? "font"
              : "";
};

// the listing's mask icons (main.css --i-*) by kind
const IC: Record<string, string> = {
  image: "image",
  audio: "audio",
  video: "video",
  font: "font",
  bin: "bin",
  text: "json",
};
/** a file's icon name in the listing's set */
export const icon = (n: string) => IC[kind(n)] || "file";
