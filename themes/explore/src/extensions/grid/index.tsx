// Grid view of a plain folder listing (html.gv). Thumbnails are the raw images themselves; a
// champion's skins folder shows each skin's splash tile. The grid is always windowed: only the
// rows near the viewport exist, reusing a small pool of cards (the vlist approach), so a folder of
// 30k profile icons costs the same as one of 30.
//
// Mode: the toolbar list/grid toggle switches html.gv in place and writes ?view=grid|list into the
// URL (replaceState), so reload, Back and shared links keep it for that folder. The default when
// the URL has none is cd.prefs.view ("grid" | "list"; boot.ts), else auto: grid for all-image
// folders and skins folders (CD.enhanceListing in boot.ts). Selection and keyboard moves belong to the details
// extension; it reads `#grid[data-cols]` for Up/Down and this extension scrolls the selected card
// in on `cd:sel`. Cards, names and pictures are in state/.

import type { Ctx } from "../../core/ext/api";
import { t } from "../../core/i18n";
import { onScroll, scroller, scrollTop } from "../../core/scroll";
import "./grid.css";
import { type Row, readyRows, settle, sheetTop, shownRows } from "../../lib/rows";
import { createCards } from "./state/cards";
import { nameWidth } from "./state/name-width";
import { thumbnails } from "./state/thumbnails";

const d = document;
const h = d.documentElement;

export default async function mount({ CD, route }: Ctx) {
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
    const b = (e.target as Element).closest?.<HTMLElement>(".toolbar [data-view]");
    if (b) set(b.dataset.view || "list");
  });
  // the press on a toggle that activated this is replayed by core (core/ext/host.ts) into the above
  if (h.classList.contains("gv")) build();

  async function build() {
    if (built) return;
    built = true;
    await readyRows();
    const list = d.getElementById("list");
    if (!list) return;
    const pictures = thumbnails(route);
    const grid = d.createElement("div");
    grid.id = "grid";
    if (/icons/i.test(route.prefix)) grid.className = "grid--icons";
    const cards = d.createElement("div");
    cards.className = "grid__cards";
    grid.append(cards);
    list.after(grid);

    let rows: Row[] = shownRows();
    let cols = 1;
    let rh = 180;
    let gap = 0;
    let top = 0;
    // the width of a card name's line (from measure()) and the text's width (state/name-width.ts)
    let pw = 0;
    const names = nameWidth(grid);
    const { pool, card, fill, reset } = createCards({
      box: cards,
      picture: pictures.of,
      failed: pictures.failed,
      line: () => pw,
      width: names.width,
      size: (r) => (r.dir ? t("grid.folder") : CD.formatSize(r.size)),
    });

    let raf = 0;
    const draw = () => {
      raf = 0;
      const y = scrollTop() - top;
      const r0 = Math.max(0, Math.floor((y - innerHeight / 2) / rh));
      const r1 = Math.ceil((y + innerHeight * 1.5) / rh);
      const i0 = Math.min(rows.length, r0 * cols);
      const i1 = Math.min(rows.length, r1 * cols);
      cards.style.transform = `translateY(${r0 * rh}px)`;
      for (let k = 0; k < i1 - i0; k++) fill(pool[k] || card(), rows[i0 + k]);
      for (let k = i1 - i0; k < pool.length; k++) pool[k].hidden = true;
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    // the rows and line width the two-line choice was made for
    let tr: Row[] = [];
    let tp = -1;
    // layout reads only on start, resize and filter, never per scroll frame
    const measure = () => {
      if (!h.classList.contains("gv")) return;
      const cs = getComputedStyle(cards);
      cols = Math.max(1, cs.gridTemplateColumns.split(" ").length);
      const probe = pool[0] || card();
      if (rows[0]) fill(probe, rows[0]);
      // the name box's line; a new width re-breaks every name (1px to spare for rounding)
      const cn = probe.children[1] as HTMLElement;
      const ns = getComputedStyle(cn);
      const w = Math.floor(
        cn.getBoundingClientRect().width -
          parseFloat(ns.paddingLeft) -
          parseFloat(ns.paddingRight) -
          1,
      );
      if (w !== pw) {
        pw = w;
        names.clear();
        reset();
      }
      // two name lines on every card once one name needs them (a folder of short names keeps one)
      if (rows !== tr || pw !== tp) {
        tr = rows;
        tp = pw;
        grid.classList.toggle(
          "grid--two-lines",
          rows.some((r) => names.width(r.name) > pw),
        );
      }
      gap = parseFloat(cs.rowGap) || 0;
      rh = (probe.offsetHeight || 160) + gap;
      top = grid.getBoundingClientRect().top + scrollTop();
      grid.style.height = `${Math.max(0, Math.ceil(rows.length / cols) * rh - (parseFloat(cs.rowGap) || 0))}px`;
      grid.dataset.cols = String(cols);
      draw();
    };
    measure();
    onScroll(queue);
    pictures.probe(() => {
      reset();
      queue();
    });
    // the grid's own size, and the page's: anything above it that grows or goes (the champion
    // picker coming in, the notice hidden) moves the grid, and the window of cards with it
    const ro = new ResizeObserver(measure);
    ro.observe(grid);
    const mn = d.getElementById("main");
    if (mn) ro.observe(mn);
    // density (settings: html.p-compact) and showing the grid again change the card size
    const key = () => `${h.classList.contains("gv")}${h.classList.contains("p-compact")}`;
    let was = key();
    new MutationObserver(() => {
      if (key() === was) return;
      was = key();
      measure();
    }).observe(h, { attributes: true, attributeFilter: ["class"] });
    const filt = d.getElementById("filt");
    let fr = 0;
    const reread = () => {
      cancelAnimationFrame(fr);
      fr = requestAnimationFrame(() => {
        rows = shownRows();
        reset();
        measure();
      });
    };
    filt?.addEventListener("input", reread);
    // the sort extension reordered the rows
    d.addEventListener("cd:sort", reread);
    // keep the selection on screen, above the phone's details sheet: a tap glides there. The whole
    // card counts, its name and size lines included. Centred in the room between the bar and the
    // sheet; a card taller than that room (the sheet of an image is most of a phone) keeps its name
    // and size above the sheet and slides the top of its picture under the glass bar.
    const show = (i: number, glide: boolean) => {
      if (i < 0) return;
      const y = grid.getBoundingClientRect().top + Math.floor(i / cols) * rh;
      const ch = rh - gap;
      const bot = sheetTop() - 8;
      if (y >= 80 && y + ch <= bot) return;
      scroller().scrollTo({
        top: scrollTop() + y - (ch <= bot - 80 ? (80 + bot - ch) / 2 : bot - ch),
        behavior:
          glide && !matchMedia("(prefers-reduced-motion:reduce)").matches ? "smooth" : "instant",
      });
    };
    d.addEventListener("cd:sel", (e) => {
      const s = (e as CustomEvent).detail as {
        href: string;
        kb: boolean;
      } | null;
      // keyboard moves anywhere; on a phone also taps and links, which open the sheet over the card
      if (!s || (!s.kb && innerWidth > 860) || !h.classList.contains("gv")) return;
      show(
        rows.findIndex((r) => r.href === s.href),
        !s.kb,
      );
    });
    // a #f= link selected the file before the grid existed: bring its card in now, and keep it in
    // while the page around it is still building
    const f = /^#f=(.+)$/.exec(location.hash)?.[1];
    if (f)
      try {
        const n = decodeURIComponent(f);
        settle(() => {
          if (h.classList.contains("gv") && location.hash === `#f=${f}`)
            show(
              rows.findIndex((r) => r.name === n),
              false,
            );
        });
      } catch {}
  }
}
