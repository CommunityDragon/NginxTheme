// The listing as data, shared by the details and grid islands (bundled into a small shared chunk).
// Rows come from nginx's table, or, once the vlist island has emptied it (folders over 3000 rows),
// from the arrays vlist keeps on its <tbody class=vl> (`.cd`, see vlist/index.tsx).
export interface Row {
  /** href as nginx wrote it (relative, URL-encoded); folders end in "/" */
  h: string;
  /** decoded name, no trailing slash */
  n: string;
  /** size text from the listing ("115.0 KiB", "-" for folders) */
  s: string;
  /** nginx date text, "2026-Nov-18 07:24" (UTC) */
  d: string;
  dir: boolean;
}

type VL = HTMLElement & {
  cd?: { href: string[]; name: string[]; size: string[]; date: string[] };
};

const dec = (h: string) => {
  try {
    return decodeURIComponent(h);
  } catch {
    return h;
  }
};
const mk = (h: string, s: string, d: string): Row => ({
  h,
  n: dec(h).replace(/\/$/, ""),
  s: s.trim(),
  d: d.trim(),
  dir: h.endsWith("/"),
});

let memo: Row[] | undefined;
export function rows(): Row[] {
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
      if (!h || h === "../") continue;
      const dc = r.cells[2];
      out.push(
        mk(
          h,
          r.cells[1]?.textContent || "",
          dc?.title || dc?.textContent || "",
        ),
      );
    }
  memo = out;
  return out;
}

/**
 * rows once they can be read cheaply: on big folders (html.big) wait for the vlist island to move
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
export const query = () =>
  (document.getElementById("filt") as HTMLInputElement | null)?.value
    .trim()
    .toLowerCase() || "";

/** rows that pass the current filter */
export function shown(): Row[] {
  const q = query();
  return q ? rows().filter((r) => r.n.toLowerCase().includes(q)) : rows();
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
