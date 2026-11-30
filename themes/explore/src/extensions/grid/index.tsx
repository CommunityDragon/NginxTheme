// Grid view of a plain folder listing (html.is-grid-view). Thumbnails are the raw images themselves; a
// champion's skins folder shows each skin's splash tile. The grid is always windowed: only the
// rows near the viewport exist, reusing a small pool of cards (the vlist approach), so a folder of
// 30k profile icons costs the same as one of 30.
//
// Mode: the toolbar list/grid toggle switches html.is-grid-view in place and writes ?view=grid|list into the
// URL (replaceState), so reload, Back and shared links keep it for that folder. The default when
// the URL has none is cd.prefs.view ("grid" | "list"; boot.ts), else auto: grid for all-image
// folders and skins folders (CD.enhanceListing in boot.ts). Selection and keyboard moves belong to
// the details extension; it reads `#grid[data-cols]` for Up/Down and this extension scrolls the
// selected card in on `cd:sel`. Cards, names and pictures are in state/.
//
// mount() sets up, in order:
// 1. the list/grid toggle's clicks;
// 2. the grid, now if html.is-grid-view is on, else once the toggle turns it on.
//
// build() sets up, in order:
// 1. #grid after #list, and the card pool;
// 2. drawing the cards in the window, and measuring the layout (on start, resize and filter);
// 3. the events: scroll, the skins' tiles probe, resizes, density and mode changes, the filter
//    and cd:sort;
// 4. scrolling the selected card in on cd:sel, and the card a #f= link names.

import type { Ctx } from "../../core/ext/api";
import { t } from "../../core/i18n";
import { onScroll, scroller, scrollTop } from "../../core/scroll";
import "./grid.css";
import { type Row, readyRows, settle, sheetTop, shownRows } from "../../lib/rows";
import { createCards } from "./state/cards";
import { nameWidth } from "./state/name-width";
import { thumbnails } from "./state/thumbnails";

const doc = document;
const html = doc.documentElement;

/** the list/grid toggle, and the grid while html.is-grid-view is on */
export default async function mount({ CD, route }: Ctx) {
  let built = false;
  const setMode = (mode: string) => {
    const isGrid = mode === "grid";
    html.classList.toggle("is-grid-view", isGrid);
    const url = new URL(location.href);
    url.searchParams.set("view", mode);
    history.replaceState(history.state, "", url);
    if (isGrid) build();
  };
  doc.addEventListener("click", (e) => {
    const toggle = (e.target as Element).closest?.<HTMLElement>(".toolbar [data-view]");
    if (toggle) setMode(toggle.dataset.view || "list");
  });
  // the press on a toggle that activated this is replayed by core (core/ext/host.ts) into the above
  if (html.classList.contains("is-grid-view")) build();

  async function build() {
    if (built) return;
    built = true;
    await readyRows();
    const list = doc.getElementById("list");
    if (!list) return;
    const pictures = thumbnails(route);
    const grid = doc.createElement("div");
    grid.id = "grid";
    if (/icons/i.test(route.prefix)) grid.className = "grid--icons";
    const cards = doc.createElement("div");
    cards.className = "grid__cards";
    grid.append(cards);
    list.after(grid);

    let rows: Row[] = shownRows();
    let columns = 1;
    let rowHeight = 180;
    let gap = 0;
    let top = 0;
    // the width of a card name's line (from measure()) and the text's width (state/name-width.ts)
    let lineWidth = 0;
    const names = nameWidth(grid);
    const { pool, card, fill, reset } = createCards({
      box: cards,
      picture: pictures.of,
      failed: pictures.failed,
      lineWidth: () => lineWidth,
      width: names.width,
      size: (row) => (row.dir ? t("grid.folder") : CD.formatSize(row.size)),
    });

    let frame = 0;
    const draw = () => {
      frame = 0;
      const y = scrollTop() - top;
      const firstRow = Math.max(0, Math.floor((y - innerHeight / 2) / rowHeight));
      const endRow = Math.ceil((y + innerHeight * 1.5) / rowHeight);
      const firstIndex = Math.min(rows.length, firstRow * columns);
      const endIndex = Math.min(rows.length, endRow * columns);
      cards.style.transform = `translateY(${firstRow * rowHeight}px)`;
      for (let k = 0; k < endIndex - firstIndex; k++) fill(pool[k] || card(), rows[firstIndex + k]);
      for (let k = endIndex - firstIndex; k < pool.length; k++) pool[k].hidden = true;
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    // the rows and line width the two-line choice was made for
    let twoLineRows: Row[] = [];
    let twoLineWidth = -1;
    // layout reads only on start, resize and filter, never per scroll frame
    const measure = () => {
      if (!html.classList.contains("is-grid-view")) return;
      const cardsStyle = getComputedStyle(cards);
      columns = Math.max(1, cardsStyle.gridTemplateColumns.split(" ").length);
      const probe = pool[0] || card();
      if (rows[0]) fill(probe, rows[0]);
      // the name box's line; a new width re-breaks every name (1px to spare for rounding)
      const nameBox = probe.children[1] as HTMLElement;
      const nameStyle = getComputedStyle(nameBox);
      const w = Math.floor(
        nameBox.getBoundingClientRect().width -
          parseFloat(nameStyle.paddingLeft) -
          parseFloat(nameStyle.paddingRight) -
          1,
      );
      if (w !== lineWidth) {
        lineWidth = w;
        names.clear();
        reset();
      }
      // two name lines on every card once one name needs them (a folder of short names keeps one)
      if (rows !== twoLineRows || lineWidth !== twoLineWidth) {
        twoLineRows = rows;
        twoLineWidth = lineWidth;
        grid.classList.toggle(
          "grid--two-lines",
          rows.some((row) => names.width(row.name) > lineWidth),
        );
      }
      gap = parseFloat(cardsStyle.rowGap) || 0;
      rowHeight = (probe.offsetHeight || 160) + gap;
      top = grid.getBoundingClientRect().top + scrollTop();
      grid.style.height = `${Math.max(0, Math.ceil(rows.length / columns) * rowHeight - (parseFloat(cardsStyle.rowGap) || 0))}px`;
      grid.dataset.cols = String(columns);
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
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(grid);
    const main = doc.getElementById("main");
    if (main) resizeObserver.observe(main);
    // density (settings: html.p-compact) and showing the grid again change the card size
    const layoutKey = () =>
      `${html.classList.contains("is-grid-view")}${html.classList.contains("p-compact")}`;
    let lastLayout = layoutKey();
    new MutationObserver(() => {
      if (layoutKey() === lastLayout) return;
      lastLayout = layoutKey();
      measure();
    }).observe(html, { attributes: true, attributeFilter: ["class"] });
    const filterInput = doc.getElementById("filt");
    let rereadFrame = 0;
    const reread = () => {
      cancelAnimationFrame(rereadFrame);
      rereadFrame = requestAnimationFrame(() => {
        rows = shownRows();
        reset();
        measure();
      });
    };
    filterInput?.addEventListener("input", reread);
    // the sort extension reordered the rows
    doc.addEventListener("cd:sort", reread);
    // keep the selection on screen, above the phone's details sheet: a tap glides there. The whole
    // card counts, its name and size lines included. Centred in the room between the bar and the
    // sheet; a card taller than that room (the sheet of an image is most of a phone) keeps its name
    // and size above the sheet and slides the top of its picture under the glass bar.
    const showCard = (i: number, glide: boolean) => {
      if (i < 0) return;
      const y = grid.getBoundingClientRect().top + Math.floor(i / columns) * rowHeight;
      const cardHeight = rowHeight - gap;
      const roomBottom = sheetTop() - 8;
      if (y >= 80 && y + cardHeight <= roomBottom) return;
      scroller().scrollTo({
        top:
          scrollTop() +
          y -
          (cardHeight <= roomBottom - 80
            ? (80 + roomBottom - cardHeight) / 2
            : roomBottom - cardHeight),
        behavior:
          glide && !matchMedia("(prefers-reduced-motion:reduce)").matches ? "smooth" : "instant",
      });
    };
    doc.addEventListener("cd:sel", (e) => {
      const selection = (e as CustomEvent).detail as {
        href: string;
        kb: boolean;
      } | null;
      // keyboard moves anywhere; on a phone also taps and links, which open the sheet over the card
      if (
        !selection ||
        (!selection.kb && innerWidth > 860) ||
        !html.classList.contains("is-grid-view")
      )
        return;
      showCard(
        rows.findIndex((row) => row.href === selection.href),
        !selection.kb,
      );
    });
    // a #f= link selected the file before the grid existed: bring its card in now, and keep it in
    // while the page around it is still building
    const encodedName = /^#f=(.+)$/.exec(location.hash)?.[1];
    if (encodedName)
      try {
        const fileName = decodeURIComponent(encodedName);
        settle(() => {
          if (html.classList.contains("is-grid-view") && location.hash === `#f=${encodedName}`)
            showCard(
              rows.findIndex((row) => row.name === fileName),
              false,
            );
        });
      } catch {}
  }
}
