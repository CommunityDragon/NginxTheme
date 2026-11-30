// One sort of the listing: the rows (or vlist's arrays) reordered as nginx orders them, the heads'
// links flipped, the query written into the URL
import { bytesOf, decodeSafely, orderRows, timestamp } from "../../../lib/rows";

type VL = HTMLElement & {
  cd?: { href: string[]; name: string[]; size: string[]; date: string[] };
};
interface E {
  /** index in the current order */
  i: number;
  n: string;
  dir: boolean;
  s: number;
  m: number;
}
/** nginx's ?C= per column: name, size, date */
export const KEYS = ["N", "S", "M"];

export function sortRows(
  list: HTMLElement,
  c: number,
  desc: boolean,
  ex: Map<string, [number, number]> | null,
) {
  const d = document;
  const q = `?C=${KEYS[c]}&O=${desc ? "D" : "A"}`;
  const vl = list.querySelector<VL>("tbody.vl")?.cd;
  const tb = list.querySelector<HTMLTableSectionElement>("tbody:not(.vl)");
  // the rows as entries, in their current order (the parent row stays first and out of it)
  const trs: HTMLTableRowElement[] = [];
  const es: E[] = [];
  const add = (href: string, s: string, dt: string) => {
    const path = href.split("?")[0];
    const dir = path.endsWith("/");
    const n = decodeSafely(path).replace(/\/$/, "");
    const x = ex?.get(n);
    es.push({
      i: es.length,
      n,
      dir,
      s: x && x[0] >= 0 ? x[0] : dir ? -1 : bytesOf(s),
      m: x?.[1] || timestamp(dt),
    });
  };
  if (vl) for (let i = 0; i < vl.href.length; i++) add(vl.href[i], vl.size[i], vl.date[i]);
  else if (tb)
    for (const r of tb.rows) {
      const h = r.cells[0]?.firstElementChild?.getAttribute("href");
      if (!h || h.split("?")[0] === "../") continue;
      const [, sc, dc] = r.cells;
      trs.push(r);
      add(h, sc?.dataset.s || sc?.textContent || "", dc?.dataset.d || dc?.textContent || "");
    }
  const by = (x: E, y: E) => (x.n < y.n ? -1 : x.n > y.n ? 1 : 0);
  const key =
    c === 1
      ? (x: E, y: E) => (x.dir ? 0 : x.s - y.s)
      : c === 2
        ? (x: E, y: E) => x.m - y.m
        : () => 0;
  const sgn = desc ? -1 : 1;
  es.sort((x, y) => (x.dir !== y.dir ? (x.dir ? -1 : 1) : sgn * (key(x, y) || by(x, y))));
  const perm = es.map((x) => x.i);

  // folders carry the order into their links, as nginx writes them ("x/?C=S&O=A")
  const fold = (h: string) => {
    const path = h.split("?")[0];
    return path.endsWith("/") ? path + q : h;
  };
  if (vl) {
    for (const k of ["href", "name", "size", "date"] as const) {
      const o = vl[k].slice();
      for (let j = 0; j < perm.length; j++) vl[k][j] = o[perm[j]];
    }
    for (let j = 0; j < vl.href.length; j++) vl.href[j] = fold(vl.href[j]);
  } else if (tb) {
    const f = d.createDocumentFragment();
    for (const j of perm) {
      const r = trs[j];
      const l = r.cells[0]?.firstElementChild;
      const h = l?.getAttribute("href");
      if (l && h) l.setAttribute("href", fold(h));
      f.append(r);
    }
    tb.append(f);
    const up = tb.querySelector("tr.up a");
    if (up) up.setAttribute("href", `../${q}`);
  }
  // the shared row model (details, grid) in the same order, with the same links
  orderRows(perm, fold);

  // heads: the active one marked; its label and arrow both flip the order, the others sort ascending
  // on the label and descending on the arrow (nginx's own links)
  list.querySelectorAll<HTMLElement>("thead th").forEach((th, i) => {
    const [la, ar] = th.querySelectorAll("a");
    if (!ar) return;
    const on = i === c;
    const k = KEYS[i];
    la.setAttribute("href", `?C=${k}&O=${on && !desc ? "D" : "A"}`);
    ar.setAttribute("href", `?C=${k}&O=${on && !desc ? "D" : on ? "A" : "D"}`);
    th.className = on ? (desc ? "on dsc" : "on") : "";
    if (on) th.ariaSort = desc ? "descending" : "ascending";
    else th.removeAttribute("aria-sort");
  });

  const u = new URL(location.href);
  u.searchParams.set("C", KEYS[c]);
  u.searchParams.set("O", desc ? "D" : "A");
  if (u.hash === "#list") u.hash = "";
  history.replaceState(history.state, "", u);
  // vlist and the grid repaint from the reordered rows
  d.dispatchEvent(new CustomEvent("cd:sort"));
}
