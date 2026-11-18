// Grid view of a plain folder listing (html.gv). Thumbnails are the raw images themselves; a
// champion's skins folder shows each skin's splash tile. The grid is always windowed: only the
// rows near the viewport exist, reusing a small pool of cards (the vlist approach), so a folder of
// 30k profile icons costs the same as one of 30.
//
// Mode: the toolbar list/grid toggle switches html.gv in place and writes ?view=grid|list into the
// URL (replaceState), so reload, Back and shared links keep it for that folder. The default when the
// URL has none is cd.prefs.view ("grid" | "list"; boot.ts), else auto: grid for all-image folders and
// skins folders (CD.e in boot.ts). Selection and keyboard moves belong to the details island; it
// reads `#grid[data-cols]` for Up/Down and this island scrolls the selected card in on `cd:sel`.

import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import "./grid.css";
import { kind, type Row, ready, shown } from "../details/rows";

const d = document;
const h = d.documentElement;
const IC: Record<string, string> = {
  image: "image",
  audio: "audio",
  video: "video",
  font: "font",
  bin: "bin",
  text: "json",
};

export default async function mount({ el, route }: IslandCtx) {
  let built = false;
  const set = (m: string) => {
    const g = m === "grid";
    h.classList.toggle("gv", g);
    const u = new URL(location.href);
    u.searchParams.set("view", m);
    history.replaceState(history.state, "", u);
    if (g) build();
  };
  d.addEventListener("click", (e) => {
    const b = (e.target as Element).closest?.<HTMLElement>(
      ".toolbar [data-view]",
    );
    if (b) set(b.dataset.view || "list");
  });
  const v0 = (el as HTMLElement | undefined)?.dataset?.view;
  if (v0) set(v0);
  if (h.classList.contains("gv")) build();

  async function build() {
    if (built) return;
    built = true;
    await ready();
    const list = d.getElementById("list");
    if (!list) return;
    const skins = /characters\/([^/]+)\/skins\/$/.exec(route.prefix)?.[1];
    const grid = d.createElement("div");
    grid.id = "grid";
    if (/icons/i.test(route.prefix)) grid.className = "icons";
    const gw = d.createElement("div");
    gw.className = "gw";
    grid.append(gw);
    list.after(grid);

    let rows: Row[] = shown();
    let cols = 1;
    let rh = 180;
    let top = 0;
    const pool: HTMLAnchorElement[] = [];
    const card = () => {
      const a = d.createElement("a");
      a.className = "card";
      a.innerHTML =
        '<div class=th></div><div class=cn></div><div class="cs num"></div>';
      gw.append(a);
      pool.push(a);
      return a;
    };
    // thumbnails that failed (chroma-only skin folders have no splash tile): icon from then on
    const bad = new Set<string>();
    const thumb = (r: Row) => {
      let src = "";
      if (skins && r.dir) {
        const m = /^(base|skin(\d+))$/.exec(r.n);
        if (m)
          src = `${r.h}images/${skins}_splash_tile_${m[2] ? +m[2] : 0}.jpg`;
      } else if (!r.dir && kind(r.n) === "image") src = r.h;
      return bad.has(src) ? "" : src;
    };
    const icon = (th: HTMLElement, r: Row) => {
      const k = r.dir ? "folder" : IC[kind(r.n)] || "file";
      th.innerHTML = `<span class=gi style="--ic:var(--i-${k})"></span>`;
    };
    const fill = (a: HTMLAnchorElement, r: Row) => {
      a.hidden = false;
      if (a.getAttribute("href") === r.h) return;
      a.setAttribute("href", r.h);
      a.title = r.n;
      a.classList.toggle("d", r.dir);
      const [th, cn, cs] = a.children as unknown as HTMLElement[];
      const src = thumb(r);
      if (src) {
        const img =
          (th.firstElementChild as HTMLImageElement | null)?.tagName === "IMG"
            ? (th.firstElementChild as HTMLImageElement)
            : d.createElement("img");
        img.alt = "";
        img.loading = "lazy";
        img.decoding = "async";
        img.onerror = () => {
          bad.add(src);
          if (a.getAttribute("href") === r.h) icon(th, r);
        };
        img.src = src;
        if (img.parentNode !== th) th.replaceChildren(img);
      } else icon(th, r);
      cn.textContent = r.n;
      cs.textContent = r.dir ? t("grid.folder") : r.s;
    };

    let raf = 0;
    const draw = () => {
      raf = 0;
      const y = scrollY - top;
      const r0 = Math.max(0, Math.floor((y - innerHeight / 2) / rh));
      const r1 = Math.ceil((y + innerHeight * 1.5) / rh);
      const i0 = Math.min(rows.length, r0 * cols);
      const i1 = Math.min(rows.length, r1 * cols);
      gw.style.transform = `translateY(${r0 * rh}px)`;
      for (let k = 0; k < i1 - i0; k++) fill(pool[k] || card(), rows[i0 + k]);
      for (let k = i1 - i0; k < pool.length; k++) pool[k].hidden = true;
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    // layout reads only on start, resize and filter, never per scroll frame
    const measure = () => {
      if (!h.classList.contains("gv")) return;
      const cs = getComputedStyle(gw);
      cols = Math.max(1, cs.gridTemplateColumns.split(" ").length);
      const probe = pool[0] || card();
      if (rows[0]) fill(probe, rows[0]);
      rh = (probe.offsetHeight || 160) + (parseFloat(cs.rowGap) || 0);
      top = grid.getBoundingClientRect().top + scrollY;
      grid.style.height = `${Math.max(0, Math.ceil(rows.length / cols) * rh - (parseFloat(cs.rowGap) || 0))}px`;
      grid.dataset.cols = String(cols);
      draw();
    };
    measure();
    addEventListener("scroll", queue, { passive: true });
    new ResizeObserver(measure).observe(grid);
    // density (settings: html.p-compact) and showing the grid again change the card size
    const key = () =>
      `${h.classList.contains("gv")}${h.classList.contains("p-compact")}`;
    let was = key();
    new MutationObserver(() => {
      if (key() === was) return;
      was = key();
      measure();
    }).observe(h, { attributes: true, attributeFilter: ["class"] });
    const filt = d.getElementById("filt");
    let fr = 0;
    filt?.addEventListener("input", () => {
      cancelAnimationFrame(fr);
      fr = requestAnimationFrame(() => {
        rows = shown();
        for (const a of pool) a.removeAttribute("href");
        measure();
      });
    });
    // keep a keyboard-moved selection on screen
    d.addEventListener("cd:sel", (e) => {
      const s = (e as CustomEvent).detail as {
        href: string;
        kb: boolean;
      } | null;
      if (!s?.kb || !h.classList.contains("gv")) return;
      const i = rows.findIndex((r) => r.h === s.href);
      if (i < 0) return;
      const y = top + Math.floor(i / cols) * rh - scrollY;
      const sheet = innerWidth <= 860 ? innerHeight * 0.64 : 0;
      if (y < 80 || y + rh > innerHeight - sheet)
        scrollBy({ top: y - (innerHeight - sheet - rh) / 2 });
    });
  }
}
