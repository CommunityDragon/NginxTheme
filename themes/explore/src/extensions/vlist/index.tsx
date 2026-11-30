// Every listing: long file names fitted to the name column (state/names.ts). Over 3000 rows it is
// also windowed (profile icons, summoner icons, ...): nginx has already sent every row; this reads
// them once into arrays, empties the table body and keeps a small pool of <tr> elements positioned
// over a body of the full height. The markup of each row matches nginx's, so the listing CSS
// (icons, columns, density) applies unchanged.
// Plain DOM on purpose: no framework is needed for a row pool.
import type { Ctx } from "../../core/ext/api";
import { onScroll, scrollTop } from "../../core/scroll";
import { cut, names } from "./state/names";

export default function mount({ CD }: Ctx) {
  names();
  if (!CD.isBigListing) return;
  const d = document;
  const tb = d.querySelector<HTMLTableSectionElement>("#list tbody");
  if (!tb) return;
  const href: string[] = [];
  const name: string[] = [];
  const size: string[] = [];
  const date: string[] = [];
  let up: HTMLTableRowElement | null = null;
  for (const r of tb.rows) {
    const a = r.cells[0]?.firstElementChild as HTMLAnchorElement | null;
    const hr = a?.getAttribute("href");
    if (!a || !hr) continue;
    if (hr.split("?")[0] === "../") {
      up = r;
      continue;
    }
    href.push(hr);
    name.push(a.title || a.textContent || "");
    // boot formats the first rows as they stream in, keeping nginx's text in data-s / data-d
    const [, sc, dc] = r.cells;
    size.push(sc?.dataset.s || sc?.textContent || "");
    date.push(dc?.dataset.d || dc?.textContent || "");
  }
  tb.replaceChildren(...(up ? [up] : []));
  const body = d.createElement("tbody");
  body.className = "vl";
  body.style.position = "relative";
  tb.after(body);
  // hook for the grid and details extensions: the rows live here once the table body is emptied
  Object.assign(body, { cd: { href, name, size, date } });

  let idx = href.map((_, i) => i);
  let rh = 38;
  let top = 0;
  const pool: HTMLTableRowElement[] = [];
  const row = () => {
    const tr = d.createElement("tr");
    tr.style.cssText = "position:absolute;left:0;right:0;top:0;content-visibility:visible";
    tr.innerHTML = '<td class="link"><a></a></td><td class="size"></td><td class="date"></td>';
    body.append(tr);
    pool.push(tr);
    return tr;
  };
  const fill = (tr: HTMLTableRowElement, i: number) => {
    if (tr.dataset.i === String(i)) return;
    tr.dataset.i = String(i);
    const a = tr.cells[0].firstElementChild as HTMLAnchorElement;
    const n = name[i];
    // a sorted listing writes folders as "x/?C=M&O=A"
    const dir = href[i].split("?")[0].endsWith("/");
    a.href = href[i];
    a.title = n;
    tr.className = dir ? "d" : "";
    // named as CD.enhanceListing names the rows: the stem is cut in the middle, its end and the extension stay
    // the size first: cut() counts it in the name's room
    tr.cells[1].textContent = CD.formatSize(size[i]);
    if (dir) a.textContent = n.replace(/\/$/, "");
    else {
      CD.splitFileName(a, n);
      cut(a);
    }
    tr.cells[2].title = CD.formatDate(date[i], 1);
    tr.cells[2].textContent = CD.formatDate(date[i]);
  };

  // layout reads happen only here (on start, resize, density change), never per scroll frame
  const measure = () => {
    const probe = pool[0] || row();
    probe.style.visibility = "hidden";
    rh = probe.offsetHeight || 38;
    probe.style.visibility = "";
    top = body.getBoundingClientRect().top + scrollTop();
    body.style.height = `${idx.length * rh}px`;
  };
  let queued = false;
  const paint = () => {
    queued = false;
    const first = Math.max(0, Math.floor((scrollTop() - top) / rh) - 10);
    const count = Math.min(idx.length - first, Math.ceil(innerHeight / rh) + 20);
    while (pool.length < count) row();
    for (let k = 0; k < pool.length; k++) {
      const tr = pool[k];
      if (k >= count) {
        tr.hidden = true;
        continue;
      }
      tr.hidden = false;
      fill(tr, idx[first + k]);
      tr.style.transform = `translateY(${(first + k) * rh}px)`;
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
  new MutationObserver(remeasure).observe(d.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });

  // filter from the toolbar (core dispatches cd:filter for big listings)
  const empty = d.getElementById("empty");
  const cnt = d.getElementById("cnt");
  const total = cnt?.textContent || "";
  const filt = d.getElementById("filt") as HTMLInputElement | null;
  const apply = (q: string) => {
    idx = [];
    for (let i = 0; i < name.length; i++) if (!q || name[i].toLowerCase().includes(q)) idx.push(i);
    for (const tr of pool) delete tr.dataset.i;
    body.style.height = `${idx.length * rh}px`;
    if (empty) empty.hidden = idx.length > 0;
    if (cnt)
      cnt.textContent = q
        ? CD.format(CD.t("list.of", "{n} of {total}"), {
            n: idx.length.toLocaleString(CD.lang),
            total: name.length.toLocaleString(CD.lang),
          })
        : total;
    paint();
  };
  d.addEventListener("cd:filter", (e) => apply(String((e as CustomEvent).detail || "")));
  // the sort extension reordered the arrays in place
  d.addEventListener("cd:sort", () => apply(filt?.value.trim().toLowerCase() || ""));
}
