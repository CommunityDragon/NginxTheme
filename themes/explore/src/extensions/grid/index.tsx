// Grid view of a plain folder listing (html.gv). Thumbnails are the raw images themselves; a
// champion's skins folder shows each skin's splash tile. The grid is always windowed: only the
// rows near the viewport exist, reusing a small pool of cards (the vlist approach), so a folder of
// 30k profile icons costs the same as one of 30.
//
// Mode: the toolbar list/grid toggle switches html.gv in place and writes ?view=grid|list into the
// URL (replaceState), so reload, Back and shared links keep it for that folder. The default when the
// URL has none is cd.prefs.view ("grid" | "list"; boot.ts), else auto: grid for all-image folders and
// skins folders (CD.e in boot.ts). Selection and keyboard moves belong to the details extension; it
// reads `#grid[data-cols]` for Up/Down and this extension scrolls the selected card in on `cd:sel`.

import type { Ctx } from "../../core/ext/api";
import { t } from "../../core/i18n";
import { onScroll, scroller, sy } from "../../core/scroll";
import "./grid.css";
import {
  kind,
  type Row,
  ready,
  settle,
  sheetTop,
  shown,
} from "../details/rows";

/** game data's champion folders, inside a LoL patch */
const GDS = "plugins/rcp-be-lol-game-data/global/default/assets/characters/";

const d = document;
const h = d.documentElement;
// characters of a too-long name's stem kept whole at its end with the extension (cut in the
// middle), unless the stem ends in a number
const TAIL = 6;
const IC: Record<string, string> = {
  image: "image",
  audio: "audio",
  video: "video",
  font: "font",
  bin: "bin",
  text: "json",
};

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
    const b = (e.target as Element).closest?.<HTMLElement>(
      ".toolbar [data-view]",
    );
    if (b) set(b.dataset.view || "list");
  });
  // the press on a toggle that activated this is replayed by core (core/ext/host.ts) into the above
  if (h.classList.contains("gv")) build();

  async function build() {
    if (built) return;
    built = true;
    await ready();
    const list = d.getElementById("list");
    if (!list) return;
    const skins = /characters\/([^/]+)\/skins\/$/.exec(route.prefix)?.[1];
    // a champion's skins: the splash tiles are game data's (its skins folder, by the same name); the
    // game's own skins folder (models, no pictures) shows them once game data is found to have the
    // champion, one request for the folder instead of one failing picture per skin
    const sk = skins && `/${route.patch}/${GDS}${skins}/skins/`;
    let tiles = !!sk && route.prefix.startsWith(GDS);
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
    let gap = 0;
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
    // the width of a card name's line (pw, from measure()) and the text's width: each character's
    // advance, read once from a hidden name box (a canvas does not always pick the page's font).
    // Kerning only makes the real text narrower.
    let pw = 0;
    const cw = new Map<string, number>();
    const mz = d.createElement("div");
    mz.className = "cn";
    mz.ariaHidden = "true";
    mz.style.cssText =
      "position:absolute;top:0;left:0;visibility:hidden;white-space:pre;display:block;height:auto";
    grid.append(mz);
    const learn = (s: string) => {
      const add = [...new Set(s)].filter((c) => !cw.has(c));
      mz.replaceChildren(
        ...add.map((c) => {
          const e = d.createElement("span");
          e.textContent = c;
          return e;
        }),
      );
      add.forEach((c, i) => {
        cw.set(c, mz.children[i].getBoundingClientRect().width);
      });
    };
    // no allocation once every character is known (measure() runs it over the whole folder)
    const tw = (s: string): number => {
      let w = 0;
      for (const c of s) {
        const v = cw.get(c);
        if (v === undefined) {
          learn(s);
          return tw(s);
        }
        w += v;
      }
      return w;
    };
    // where a two-line name breaks inside the stem (0: the browser's own break; the extension
    // has its own): after a separator, between letters and digits or a camel hump, the fullest first
    // line that leaves a second line that fits. With none, the browser fills the first line, unless
    // that leaves the stem's last few letters alone ("announcement" + "s"): then near the middle.
    const wrap2 = (stem: string, ext: string) => {
      const all = tw(stem + ext);
      if (all <= pw || (ext && tw(stem) <= pw && tw(ext) <= pw)) return 0;
      if (all > 2 * pw) return 0;
      for (let i = stem.length - 1; i > 0; i--) {
        const a = stem[i - 1];
        const b = stem[i];
        if (
          (/[-_. ]/.test(a) ||
            b === "." ||
            /\d/.test(a) !== /\d/.test(b) ||
            (/[a-z]/.test(a) && /[A-Z]/.test(b))) &&
          tw(stem.slice(0, i)) <= pw &&
          tw(stem.slice(i) + ext) <= pw
        )
          return i;
      }
      let g = 0;
      while (g < stem.length && tw(stem.slice(0, g + 1)) <= pw) g++;
      if (stem.length - g > 3) return 0;
      let i = 1;
      while (i < stem.length && tw(stem.slice(0, i + 1)) <= all / 2) i++;
      if (tw(stem.slice(i) + ext) > pw && tw(stem.slice(0, i + 1)) <= pw) i++;
      return i < stem.length && tw(stem.slice(i) + ext) <= pw ? i : 0;
    };
    // a name longer than two lines: the first line as full as it goes (ending after a separator when
    // that keeps most of it), the second cut in the middle, so it ends in the stem's tail (a closing
    // number, as in profileicon10001, else its last TAIL characters) and the extension, the part
    // that tells item icons or skins apart. Null: no tail fits, the line clamp cuts the end.
    const cut2 = (stem: string, ext: string): [string, string] | null => {
      const ql = /\d{1,8}$/.exec(stem)?.[0].length || TAIL;
      const k = Math.max(0, stem.length - ql);
      const end = `…${stem.slice(k)}${ext}`;
      const room = pw - tw(end);
      if (room < 0) return null;
      let g = 0;
      while (g < k && tw(stem.slice(0, g + 1)) <= pw) g++;
      let j = g;
      for (let i = g; i > 0; i--)
        if (/[-_. ]/.test(stem[i - 1])) {
          if (tw(stem.slice(0, i)) >= (pw * 2) / 3) j = i;
          break;
        }
      let m = j;
      while (m < k && tw(stem.slice(j, m + 1)) <= room) m++;
      return [stem.slice(0, j), stem.slice(j, m) + end];
    };
    // thumbnails that failed (chroma-only skin folders have no splash tile): icon from then on
    const bad = new Set<string>();
    const thumb = (r: Row) => {
      let src = "";
      if (tiles && r.dir) {
        const m = /^(base|skin(\d+))$/.exec(r.n);
        if (m)
          src = `${sk}${r.n}/images/${skins}_splash_tile_${m[2] ? +m[2] : 0}.jpg`;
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
        // a fresh <img> per file: a recycled one keeps painting the previous file's picture until
        // the new one has decoded. It stays transparent over the tile colour, then fades in (.ok).
        const img = d.createElement("img");
        img.alt = "";
        img.loading = "lazy";
        img.decoding = "async";
        img.onload = () => {
          if (a.getAttribute("href") === r.h) img.classList.add("ok");
        };
        img.onerror = () => {
          bad.add(src);
          if (a.getAttribute("href") === r.h) icon(th, r);
        };
        img.src = src;
        // already in memory (rows coming back): no fade
        if (img.complete && img.naturalWidth) img.className = "ok";
        th.replaceChildren(img);
      } else icon(th, r);
      // a name longer than a line breaks where a reader would (wrap2), not wherever the line ends
      // ("announcement" + "s"), before the extension when it fits; one longer than two lines is cut
      // in its second line (cut2). Unmeasured (pw 0), the browser wraps it.
      const x = r.dir ? -1 : r.n.lastIndexOf(".");
      const stem = x > 0 ? r.n.slice(0, x) : r.n;
      const ext = x > 0 ? r.n.slice(x) : "";
      const tl = d.createElement("span");
      tl.className = "t";
      const c = pw && tw(r.n) > 2 * pw ? cut2(stem, ext) : null;
      if (c) {
        const e = d.createElement("span");
        e.className = "r";
        e.textContent = c[1];
        tl.append(c[0], d.createElement("wbr"), e);
      } else {
        const j = pw ? wrap2(stem, ext) : 0;
        tl.textContent = j ? stem.slice(0, j) : stem;
        if (j) tl.append(d.createElement("wbr"), stem.slice(j));
        if (ext) {
          const e = d.createElement("span");
          e.className = "x";
          e.textContent = ext;
          tl.append(d.createElement("wbr"), e);
        }
      }
      cn.replaceChildren(tl);
      cs.textContent = r.dir ? t("grid.folder") : CD.sz(r.s);
    };

    let raf = 0;
    const draw = () => {
      raf = 0;
      const y = sy() - top;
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
    // the rows and line width the two-line choice was made for
    let tr: Row[] = [];
    let tp = -1;
    // layout reads only on start, resize and filter, never per scroll frame
    const measure = () => {
      if (!h.classList.contains("gv")) return;
      const cs = getComputedStyle(gw);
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
        cw.clear();
        for (const a of pool) a.removeAttribute("href");
      }
      // two name lines on every card once one name needs them (a folder of short names keeps one)
      if (rows !== tr || pw !== tp) {
        tr = rows;
        tp = pw;
        grid.classList.toggle(
          "two",
          rows.some((r) => tw(r.n) > pw),
        );
      }
      gap = parseFloat(cs.rowGap) || 0;
      rh = (probe.offsetHeight || 160) + gap;
      top = grid.getBoundingClientRect().top + sy();
      grid.style.height = `${Math.max(0, Math.ceil(rows.length / cols) * rh - (parseFloat(cs.rowGap) || 0))}px`;
      grid.dataset.cols = String(cols);
      draw();
    };
    measure();
    onScroll(queue);
    if (sk && !tiles)
      fetch(`/json${sk}`, { method: "HEAD" })
        .then((r) => {
          if (!r.ok) return;
          tiles = true;
          for (const a of pool) a.removeAttribute("href");
          queue();
        })
        .catch(() => {});
    // the grid's own size, and the page's: anything above it that grows or goes (the champion
    // picker coming in, the notice hidden) moves the grid, and the window of cards with it
    const ro = new ResizeObserver(measure);
    ro.observe(grid);
    const mn = d.getElementById("main");
    if (mn) ro.observe(mn);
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
    const reread = () => {
      cancelAnimationFrame(fr);
      fr = requestAnimationFrame(() => {
        rows = shown();
        for (const a of pool) a.removeAttribute("href");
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
        top: sy() + y - (ch <= bot - 80 ? (80 + bot - ch) / 2 : bot - ch),
        behavior:
          glide && !matchMedia("(prefers-reduced-motion:reduce)").matches
            ? "smooth"
            : "instant",
      });
    };
    d.addEventListener("cd:sel", (e) => {
      const s = (e as CustomEvent).detail as {
        href: string;
        kb: boolean;
      } | null;
      // keyboard moves anywhere; on a phone also taps and links, which open the sheet over the card
      if (!s || (!s.kb && innerWidth > 860) || !h.classList.contains("gv"))
        return;
      show(
        rows.findIndex((r) => r.h === s.href),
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
              rows.findIndex((r) => r.n === n),
              false,
            );
        });
      } catch {}
  }
}
