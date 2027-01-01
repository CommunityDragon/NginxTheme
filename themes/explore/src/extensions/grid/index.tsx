// Grid view of a plain folder listing (html.is-grid-view). Thumbnails are the raw images
// themselves; a champion's skins folder shows each skin's splash tile. The grid is windowed: only
// the rows near the viewport exist, reusing a small pool of cards (the vlist approach), so a folder
// of 30k profile icons costs the same as one of 30. Only the browser's own search (Ctrl+F), which
// finds what is in the page, gets every card (lib/find-in-page.ts).
//
// Mode: the toolbar list/grid toggle switches html.is-grid-view in place and writes ?view=grid|list
// into the URL (replaceState), so reload, Back and shared links keep it for that folder. The
// default when the URL has none is cd.prefs.view ("grid" | "list"; boot.ts), else auto: grid for
// all-image folders and skins folders (CD.enhanceListing in boot.ts). Selection and keyboard moves
// belong to the details extension; it reads `#grid[data-cols]` for Up/Down and this extension
// scrolls the selected card in on `cd:sel`. Cards, names and pictures are in state/.
//
// The setup, in order:
// 1. the list/grid toggle (the list.view trigger);
// 2. the grid, now if html.is-grid-view is on, else once the toggle turns it on.
// Turned off, html.is-grid-view and the ?view= it wrote go, so the listing is the plain table.
//
// buildGrid() sets up, in order:
// 1. #grid after #list (the list.after place), and the window of cards (createCardWindow: the card pool, drawing the cards
//    in the window, and measuring the layout on start, resize and filter);
// 2. the events: scroll, the champion's skins, resizes, density and mode changes, the filter
//    and cd:sort;
// 3. scrolling the selected card in on cd:sel, and the card a #f= link names.

import type { PageExt, Route } from "../../api";
import { defineExtension, t } from "../../api";
import { onEvent, SELECTION_EVENT, SORT_EVENT } from "../../lib/events";
import { onFindInPage } from "../../lib/find-in-page";
import { writeListingUrl } from "../../lib/listing-url";
import { scroller, scrollTop } from "../../lib/scroll";
import "./grid.css";
import { type Row, readyRows, settle, sheetTop, shownRows } from "../../lib/rows";
import type manifest from "./manifest";
import { createCards } from "./state/cards";
import { nameWidth } from "./state/name-width";
import { thumbnails } from "./state/thumbnails";

const doc = document;
const html = doc.documentElement;

/** a row of cards' height (with the gap) until one is measured */
const UNMEASURED_ROW_HEIGHT = 180;
/** a card's height when the probe card measures 0 */
const UNMEASURED_CARD_HEIGHT = 160;
/** the window of cards, in screens from the top of the screen: half a screen above it, to half a
 *  screen below its bottom */
const SCREENS_ABOVE = 0.5;
const SCREENS_BELOW = 1.5;
/** a card whose top is above this (px from the window's top) is under the glass bar */
const BAR_BOTTOM = 80;
/** px kept free above the phone's details sheet */
const SHEET_MARGIN = 8;
/** wider than this the details are a side panel, not a sheet over the cards */
const PHONE_MAX_WIDTH = 860;

/** the cards near the screen, and what the rest of the grid asks of them */
type CardWindow = ReturnType<typeof createCardWindow>;

/** the list/grid toggle, and the grid while html.is-grid-view is on */
export default defineExtension<typeof manifest>((ext) => {
  let isBuilt = false;
  const buildOnce = () => {
    if (!isBuilt) {
      isBuilt = true;
      buildGrid(ext);
    }
  };

  // turned off: the plain table, and the URL as it was before the toggle wrote ?view=
  const originalView = new URL(location.href).searchParams.get("view");
  let wroteView = false;
  ext.signal.addEventListener(
    "abort",
    () => {
      html.classList.remove("is-grid-view");
      if (wroteView) {
        const url = new URL(location.href);
        if (originalView === null) {
          url.searchParams.delete("view");
        } else {
          url.searchParams.set("view", originalView);
        }
        writeListingUrl(url);
      }
    },
    { once: true },
  );

  // a press on the toggle, the first one (which started this) replayed by core
  if (isGridView()) {
    buildOnce();
  }
  return {
    triggers: {
      "list.view": (element) => {
        wroteView = true;
        setMode((element as HTMLElement).dataset.view || "list", buildOnce);
      },
    },
  };
});

function isGridView() {
  return html.classList.contains("is-grid-view");
}

/** switches the mode in place and writes it into the URL, building the grid on its first show */
function setMode(mode: string, buildOnce: () => void) {
  const isGrid = mode === "grid";
  html.classList.toggle("is-grid-view", isGrid);
  const url = new URL(location.href);
  url.searchParams.set("view", mode);
  writeListingUrl(url);
  if (isGrid) {
    buildOnce();
  }
}

/** the grid after the list, once the rows are in, kept drawn and measured */
async function buildGrid(ext: PageExt) {
  const { CD, route, signal } = ext;
  await readyRows(ext);
  if (signal.aborted || !doc.getElementById("list")) {
    return;
  }
  const pictures = thumbnails(route);
  const { grid, cards } = createGridBox(ext.page.mount, route);
  const cardWindow = createCardWindow({ grid, cards, pictures, CD });

  cardWindow.measure();
  addEventListener("scroll", cardWindow.follow, { passive: true, signal });
  onFindInPage(cardWindow.showEveryCard, signal);
  pictures.load(() => {
    if (!signal.aborted) {
      cardWindow.redrawAll();
    }
  });
  remeasureOnLayoutChange(grid, cardWindow.measure, signal);
  const filterInput = doc.getElementById("filt");
  filterInput?.addEventListener("input", cardWindow.reread, { signal });
  // the sort extension reordered the rows
  const offSort = onEvent(SORT_EVENT, cardWindow.reread);
  keepSelectionShown(cardWindow, signal);
  showLinkedCard(cardWindow, signal);
  signal.addEventListener(
    "abort",
    () => {
      offSort();
      cardWindow.stop();
    },
    { once: true },
  );
}

/** #grid after #list (the list.after place), with the box the cards go in */
function createGridBox(mount: PageExt["page"]["mount"], route: Route) {
  const grid = mount("list.after", {
    id: "grid",
    class: /icons/i.test(route.prefix) ? "grid--icons" : "",
  });
  const cards = doc.createElement("div");
  cards.className = "grid__cards";
  grid.append(cards);
  return { grid, cards };
}

/** the window of cards over the shown rows: drawn on scroll, measured on start, resize and filter */
function createCardWindow({
  grid,
  cards,
  pictures,
  CD,
}: {
  grid: HTMLElement;
  cards: HTMLElement;
  pictures: ReturnType<typeof thumbnails>;
  CD: CDGlobal;
}) {
  let rows: Row[] = shownRows();
  let columns = 1;
  let rowHeight = UNMEASURED_ROW_HEIGHT;
  let gap = 0;
  let top = 0;
  let isWindowed = true;
  // the width of a card name's line (from measure()) and the text's width (state/name-width.ts)
  let lineWidth = 0;
  let drawFrame = 0;
  let rereadFrame = 0;
  const names = nameWidth(grid);
  const { pool, card, fill, reset } = createCards({
    box: cards,
    picture: pictures.of,
    failed: pictures.failed,
    lineWidth: () => lineWidth,
    width: names.width,
    detail: (row) =>
      row.dir ? pictures.skinName(row) || t("grid.folder") : CD.formatSize(row.size),
  });
  const chooseNameLines = nameLinesChooser(grid, names.width);

  function rowsNearScreen() {
    const offset = scrollTop() - top;
    return {
      firstRow: Math.max(0, Math.floor((offset - innerHeight * SCREENS_ABOVE) / rowHeight)),
      endRow: Math.ceil((offset + innerHeight * SCREENS_BELOW) / rowHeight),
    };
  }

  function draw() {
    drawFrame = 0;
    const { firstRow, endRow } = isWindowed
      ? rowsNearScreen()
      : { firstRow: 0, endRow: Math.ceil(rows.length / columns) };
    const firstIndex = Math.min(rows.length, firstRow * columns);
    const endIndex = Math.min(rows.length, endRow * columns);
    cards.style.transform = `translateY(${firstRow * rowHeight}px)`;
    for (let k = 0; k < endIndex - firstIndex; k++) {
      fill(pool[k] || card(), rows[firstIndex + k]);
    }
    for (let k = endIndex - firstIndex; k < pool.length; k++) {
      pool[k].hidden = true;
    }
  }

  function queueDraw() {
    if (drawFrame === 0) {
      drawFrame = requestAnimationFrame(draw);
    }
  }

  // layout reads only on start, resize and filter, never per scroll frame
  function measure() {
    if (!isGridView()) {
      return;
    }

    const cardsStyle = getComputedStyle(cards);
    columns = Math.max(1, cardsStyle.gridTemplateColumns.split(" ").length);
    const probe = pool[0] || card();
    if (rows[0]) {
      fill(probe, rows[0]);
    }

    // a new width re-breaks every name
    const probeLineWidth = nameLineWidth(probe);
    if (probeLineWidth !== lineWidth) {
      lineWidth = probeLineWidth;
      names.clear();
      reset();
    }
    chooseNameLines(rows, lineWidth);

    gap = parseFloat(cardsStyle.rowGap) || 0;
    rowHeight = (probe.offsetHeight || UNMEASURED_CARD_HEIGHT) + gap;
    top = grid.getBoundingClientRect().top + scrollTop();
    grid.style.height = `${Math.max(0, Math.ceil(rows.length / columns) * rowHeight - gap)}px`;
    grid.dataset.cols = String(columns);
    cards.style.setProperty("--card-height", `${rowHeight - gap}px`);
    draw();
  }

  return {
    measure,
    /** draws the cards the page scrolled to */
    follow() {
      if (isWindowed) {
        queueDraw();
      }
    },
    /** puts a card for every row in the page, and keeps them there */
    showEveryCard() {
      isWindowed = false;
      cards.classList.add("has-every-card");
      if (isGridView()) {
        draw();
      }
    },
    /** cancels the frames still queued */
    stop() {
      cancelAnimationFrame(drawFrame);
      cancelAnimationFrame(rereadFrame);
    },
    /** every card fills again on the next frame (the skins are known) */
    redrawAll() {
      reset();
      queueDraw();
    },
    /** reads the shown rows again on the next frame (filtered or sorted) */
    reread() {
      cancelAnimationFrame(rereadFrame);
      rereadFrame = requestAnimationFrame(() => {
        rows = shownRows();
        reset();
        measure();
      });
    },
    /** scrolls the first card that matches into the room on screen */
    showCard(isTheRow: (row: Row) => boolean, glide: boolean) {
      const index = rows.findIndex(isTheRow);
      if (index < 0) {
        return;
      }
      const cardTop = grid.getBoundingClientRect().top + Math.floor(index / columns) * rowHeight;
      scrollCardIntoRoom(cardTop, rowHeight - gap, glide);
    },
  };
}

/** the name box's line, less its padding (1px to spare for rounding) */
function nameLineWidth(probe: HTMLElement) {
  const nameBox = probe.children[1] as HTMLElement;
  const nameStyle = getComputedStyle(nameBox);
  return Math.floor(
    nameBox.getBoundingClientRect().width -
      parseFloat(nameStyle.paddingLeft) -
      parseFloat(nameStyle.paddingRight) -
      1,
  );
}

/** two name lines on every card once one name needs them (a folder of short names keeps one),
 *  chosen again only for new rows or a new line width */
function nameLinesChooser(grid: HTMLElement, width: (text: string) => number) {
  let chosenRows: Row[] = [];
  let chosenWidth = -1;
  return (rows: Row[], lineWidth: number) => {
    if (rows === chosenRows && lineWidth === chosenWidth) {
      return;
    }
    chosenRows = rows;
    chosenWidth = lineWidth;
    grid.classList.toggle(
      "grid--two-lines",
      rows.some((row) => width(row.name) > lineWidth),
    );
  };
}

// keep the selection on screen, above the phone's details sheet: a tap glides there. The whole
// card counts, its name and size lines included. Centred in the room between the bar and the
// sheet; a card taller than that room (the sheet of an image is most of a phone) keeps its name
// and size above the sheet and slides the top of its picture under the glass bar.
function scrollCardIntoRoom(cardTop: number, cardHeight: number, glide: boolean) {
  const roomBottom = sheetTop() - SHEET_MARGIN;
  const isInRoom = cardTop >= BAR_BOTTOM && cardTop + cardHeight <= roomBottom;
  if (isInRoom) {
    return;
  }
  const fitsRoom = cardHeight <= roomBottom - BAR_BOTTOM;
  const offset = fitsRoom ? (BAR_BOTTOM + roomBottom - cardHeight) / 2 : roomBottom - cardHeight;
  const shouldGlide = glide && !matchMedia("(prefers-reduced-motion:reduce)").matches;
  scroller().scrollTo({
    top: scrollTop() + cardTop - offset,
    behavior: shouldGlide ? "smooth" : "instant",
  });
}

/** measures again when the grid or the page around it resizes, or the density or mode changes */
function remeasureOnLayoutChange(grid: HTMLElement, measure: () => void, signal: AbortSignal) {
  // the grid's own size, and the page's: anything above it that grows or goes (the champion
  // picker coming in, the notice hidden) moves the grid, and the window of cards with it
  const resizeObserver = new ResizeObserver(measure);
  resizeObserver.observe(grid);
  const main = doc.getElementById("main");
  if (main) {
    resizeObserver.observe(main);
  }

  // density (settings: html.p-compact) and showing the grid again change the card size
  const layoutKey = () => `${isGridView()}${html.classList.contains("p-compact")}`;
  let lastLayout = layoutKey();
  const classObserver = new MutationObserver(() => {
    if (layoutKey() === lastLayout) {
      return;
    }
    lastLayout = layoutKey();
    measure();
  });
  classObserver.observe(html, { attributes: true, attributeFilter: ["class"] });

  signal.addEventListener(
    "abort",
    () => {
      resizeObserver.disconnect();
      classObserver.disconnect();
    },
    { once: true },
  );
}

/** scrolls the selected card in */
function keepSelectionShown(cardWindow: CardWindow, signal: AbortSignal) {
  const off = onEvent(SELECTION_EVENT, (selection) => {
    if (!selection || !isGridView()) {
      return;
    }
    // keyboard moves anywhere; on a phone also taps and links, which open the sheet over the card
    const isPointerOnDesktop = !selection.kb && innerWidth > PHONE_MAX_WIDTH;
    if (isPointerOnDesktop) {
      return;
    }
    cardWindow.showCard((row) => row.href === selection.href, !selection.kb);
  });
  signal.addEventListener("abort", off, { once: true });
}

// a #f= link selected the file before the grid existed: bring its card in now, and keep it in
// while the page around it is still building
function showLinkedCard(cardWindow: CardWindow, signal: AbortSignal) {
  const linkedHash = location.hash;
  const fileName = linkedFileName(linkedHash);
  if (fileName === null) {
    return;
  }
  // a card that fails to show must not stop the rest of mount
  try {
    settle(() => {
      if (!signal.aborted && isGridView() && location.hash === linkedHash) {
        cardWindow.showCard((row) => row.name === fileName, false);
      }
    });
  } catch {}
}

/** the file name a #f= hash names, null for none (or one that does not decode) */
function linkedFileName(hash: string) {
  const encodedName = /^#f=(.+)$/.exec(hash)?.[1];
  if (!encodedName) {
    return null;
  }
  try {
    return decodeURIComponent(encodedName);
  } catch {
    return null;
  }
}
