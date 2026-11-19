// Inline in <head> of nginx-before.html (minified at build time, ~2 KB).
// Runs before <body> exists, so everything decided here is in place for the first paint:
//   - html classes: js, dark, pt-<page type>, g-<game>, p-compact, p-noart, nn (notice hidden)
//   - the locale; non-English locales document.write() a blocking dictionary script
//   - window.CD with small helpers that inline <script>CD.x()</script> calls in the shell use
// Keep it dependency-free and small: every byte here is on every page.
export {};

declare const __I18N__: Record<string, string>; // lang -> dictionary file hash
declare const __IMG__: Record<string, string>;

const d = document;
const h = d.documentElement;
const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string | null) => {
  try {
    v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  } catch {}
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = (id: string) => d.getElementById(id) as HTMLElement;

// ---- route -------------------------------------------------------------------------------
const P = location.pathname;
const seg = P.split("/")
  .filter(Boolean)
  .map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
const Q = new URLSearchParams(location.search);
const q = Q.get("game") || "";
// special views on a folder URL (?view=cdn, ?bin=ahri.bin); the island for it is chosen in core/route.ts
const bin = Q.get("bin") || "";
let vw = (Q.get("view") || (bin ? "bin" : "")).replace(/\W/g, "");
// hero art position per game (art-<game>): the coming-soon page and every page under /val/, /tft/
// and /2xko/
const ART: Record<string, string> = {
  tft: "50% 30%",
  val: "50% 28%",
  "2xko": "50% 12%",
  lor: "50% 30%",
};
// every game is served from its own root: /lol/latest/…, /val/latest/…, /tft/18.7.0/…
const GR = /^(lol|val|tft|2xko)$/;
const r0 = GR.test(seg[0]) ? seg[0] : "";
// gr: the root of a game other than League (its own art and export versions, no League blocks)
const gr = r0 === "lol" ? "" : r0;
// segments below the game root: [channel, ...folders]
const ps = r0 ? seg.slice(1) : seg;
const CH = /^(latest|pbe|\d+(?:\.\d+)+)$/;
const MON = "JanFebMarAprMayJunJulAugSepOctNovDec";
const COLOR: Record<string, string> = {
  lol: "#22c3dd",
  tft: "#a17bff",
  val: "#ff4655",
  "2xko": "#c6f35e",
  lor: "#e0ae4f",
};
let pt: PageType = "dir";
let g = gr || "lol";
// a tool view (?view=cdn, ?view=docs, ?bin=) is a "dir" page wherever it is opened.
// 404.html (nginx error_page, served at the missing URL) sets window.CD404 before this runs.
if ((window as { CD404?: number }).CD404) {
  pt = "nf";
  vw = "";
} else if (P === "/" && !vw) {
  if (q === "lor") {
    pt = "soon";
    g = q;
  } else pt = "home";
} else if (!vw && r0 && ps.length < 2 && (!ps[0] || CH.test(ps[0])))
  pt = "game";

// ---- theme + prefs -----------------------------------------------------------------------
const theme = get("cd.theme");
const dark =
  theme === "dark" ||
  (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
let prefs: {
  compact?: boolean;
  noart?: boolean;
  view?: string;
  nodet?: boolean;
} = {};
try {
  prefs = JSON.parse(get("cd.prefs") || "{}") || {};
} catch {}
// ?view=grid|list is a display mode of the plain listing, not a view: html.gv (grid island).
// No param and no saved pref ("auto"): CD.e() picks grid for all-image folders and skin folders.
const gm =
  vw === "grid" || vw === "list"
    ? vw
    : !vw && /^(grid|list)$/.test(prefs.view || "")
      ? (prefs.view as string)
      : "";
if (gm) vw = "";
const cls = ["js", `pt-${pt}`, `g-${g}`];
if (vw) cls.push("vw", `vw-${vw}`);
if (gm === "grid") cls.push("gv");
// a game's root (/lol/, /tft/, /val/): the landing block lists every version, so the plain
// listing is hidden
if (pt === "game" && !ps[0]) cls.push("lroot");
// details panel column (filled by the details island); the panel button / x toggles cd.prefs.nodet
if (pt === "dir" && !vw && !prefs.nodet) cls.push("dp");
if (dark) cls.push("dark");
if (prefs.compact) cls.push("p-compact");
if (prefs.noart) cls.push("p-noart");
if (Date.now() - Number(get("cd.notice") || 0) < 14 * 864e5) cls.push("nn");
h.className = cls.join(" ");
h.style.setProperty("--g", COLOR[g]);

// the hero <img> gets its src from CD.h() in <body>; start the download now, from <head>
const art = prefs.noart
  ? ""
  : pt === "soon" || gr
    ? __IMG__[`art-${g}`]
    : __IMG__.hero;
if (art) {
  const l = d.createElement("link");
  l.rel = "preload";
  l.as = "image";
  l.href = art;
  l.setAttribute("fetchpriority", "high");
  d.head.append(l);
}

// ---- locale ------------------------------------------------------------------------------
const ok = (l: string | null): l is string =>
  l === "en" || !!(l && __I18N__[l]);
let lang = get("cd.lang");
if (!ok(lang)) {
  lang = "en";
  for (const l of navigator.languages || [navigator.language]) {
    const b = l.slice(0, 2).toLowerCase();
    if (ok(b)) {
      lang = b;
      break;
    }
  }
}
h.lang = lang;

const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
const t = (k: string, en: string) => CD.L?.[k] || en;
const f = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const scope = () =>
  seg[0]
    ? `<span class="scope">${esc(r0 ? `${r0}/${CH.test(ps[0]) ? ps[0] : "latest"}` : seg[0])}</span>`
    : "";
// cd.ver key of a channel: "lol/latest", "val/latest"; League's outside a game root
const vk = (c: string) => `${r0 || "lol"}/${c}`;

const CD: CDGlobal = {
  pt,
  g,
  gr,
  r: r0,
  vw,
  lang,
  seg,
  n: 0,
  big: false,
  t,
  f,
  get,
  set,

  // hero: classes, art, heading and blurb. Inline right after </section class=hero>.
  h() {
    const hero = $("hero");
    const home = pt !== "dir";
    hero.classList.toggle("home", home);
    if (pt === "soon" || pt === "nf") hero.classList.add("soon");
    if (pt === "nf") hero.classList.add("nf");
    if (pt === "soon" || gr) {
      hero.classList.add("gart");
      hero.style.setProperty("--ap", ART[g]);
    }
    if (art) ($("heroImg") as HTMLImageElement).src = art;
    const h1 = $("heroH1");
    if (pt === "game" || pt === "soon") {
      h1.textContent = t(`games.${g}`, h1.dataset[g] || "");
    }
    const p = $("heroP");
    const pk = pt === "home" ? "hub" : pt === "game" || pt === "soon" ? g : "";
    p.textContent = pk ? t(`hero.${pk}`, p.dataset[pk] || "") : "";
    if (pt === "nf") {
      const nfa = $("nfacts").dataset;
      h1.textContent = t("nf.title", nfa.title || "");
      p.textContent = t("nf.text", nfa.text || "");
    }
    // tool views: title from tools.<view>, blurb from views.<view>; English in data-v<view>
    const vt = vw && h1.dataset[`v${vw}`];
    if (vt) {
      h1.textContent = t(`tools.${vw}`, vt);
      p.textContent = t(`views.${vw}`, p.dataset[`v${vw}`] || "");
    }
    CD.s();
  },

  // search control labels (hero + nav)
  s() {
    const hs = $("heroQ");
    const ms = $("miniQ");
    const hub = t("search.hub", "Search every game, e.g. ahri.bin");
    const inS = seg[0]
      ? f(esc(t("search.in", "Search in {scope}")), { scope: scope() })
      : esc(hub);
    if (hs)
      hs.innerHTML =
        pt === "home"
          ? esc(hub)
          : pt === "game" && !gr
            ? esc(t("search.game", "Search LoL files, e.g. ahri.bin"))
            : inS;
    if (ms)
      ms.innerHTML =
        pt === "home" || pt === "soon" ? esc(t("search.label", "Search")) : inS;
    // the shortcut hint says Ctrl K in the markup; Apple keyboards get the Command key
    if (/Mac|iP/.test(navigator.platform))
      d.querySelectorAll(".kk").forEach((k) => {
        k.textContent = "⌘K";
      });
  },

  // fill [data-ver] from the cache core refreshes: a channel of this page's game ("latest", "pbe")
  // or a full key ("tft/latest"). Inline after blocks that use it.
  v() {
    const v = JSON.parse(get("cd.ver") || "{}") as Record<string, string>;
    d.querySelectorAll<HTMLElement>("[data-ver]").forEach((e) => {
      const k = e.dataset.ver as string;
      e.textContent = v[k.includes("/") ? k : vk(k)] || "";
    });
    d.querySelector(`[data-ch="${ps[0]}"]`)?.classList.add("on");
  },

  // breadcrumbs + JSON link. Inline right after the pathbar. The patch segment opens the patch
  // popover (#patchpop, filled by core); deep paths fold their middle into one "…" link.
  c() {
    const nav = $("crumbs");
    const n = seg.length;
    const cut = n > 5 ? n - 3 : 0;
    let href = "/";
    let html = n
      ? ""
      : `<span class="seg cur">${esc(t("list.root", "All patches"))}</span>`;
    seg.forEach((s, i) => {
      href += `${encodeURIComponent(s)}/`;
      const last = i === n - 1 && !bin;
      if (i) {
        if (cut && i >= 2 && i < cut) {
          if (i === cut - 1)
            html += `<span class="sep">/</span><a class="seg" href="${href}" title="${esc(seg.slice(2, cut).join("/"))}">…</a>`;
          return;
        }
        html += '<span class="sep">/</span>';
      }
      if (i === (r0 ? 1 : 0) && CH.test(s)) {
        const v = (JSON.parse(get("cd.ver") || "{}") as Record<string, string>)[
          vk(s)
        ];
        html += `<button class="patch${last ? " cur" : ""}" popovertarget="patchpop" aria-haspopup="true">${esc(s)}${v ? `<span class="v">${esc(v)}</span>` : ""}<svg class="i sm"><use href="#i-down"/></svg></button>`;
      } else
        html += last
          ? `<span class="seg cur">${esc(s)}</span>`
          : `<a class="seg" href="${href}">${esc(s)}</a>`;
    });
    // the BIN viewer is a file inside the folder: one more crumb
    if (bin)
      html += `<span class="sep">/</span><span class="seg cur">${esc(bin)}</span>`;
    nav.innerHTML = html;
    ($("jsonA") as HTMLAnchorElement).href = `/json${P}`;
  },

  // nginx dates are "2026-Nov-18 07:24" in UTC. Shown as "3 hours ago" within a day,
  // "25 Jul" this year, "11 Jan 2025" before that; the cell's title keeps nginx's text.
  dt(s) {
    const m = /^(\d{4})-(\w{3})-(\d\d) (\d\d):(\d\d)$/.exec(s);
    if (!m) return s;
    const ts = Date.UTC(+m[1], MON.indexOf(m[2]) / 3, +m[3], +m[4], +m[5]);
    const ago = Date.now() - ts;
    if (ago >= 0 && ago < 864e5) {
      const hrs = Math.floor(ago / 36e5);
      return rtf.format(
        hrs ? -hrs : -Math.max(1, Math.floor(ago / 6e4)),
        hrs ? "hour" : "minute",
      );
    }
    const o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
    if (+m[1] !== new Date().getUTCFullYear()) o.year = "numeric";
    // "25 Jul" rather than the US "Jul 25" for English
    return new Date(ts).toLocaleDateString(lang === "en" ? "en-GB" : lang, o);
  },

  // listing: mark rows, split extensions, count. Inline as the first thing in nginx-after.html.
  e() {
    CD.T?.();
    const tb = d.querySelector("#list tbody") as HTMLTableSectionElement | null;
    if (!tb) return;
    const rows = tb.rows;
    const n = rows.length;
    const big = n > 3000;
    let dirs = 0;
    let imgs = 0;
    for (let i = 0; i < n; i++) {
      const r = rows[i];
      const a = r.cells[0]?.firstElementChild as HTMLAnchorElement | null;
      if (!a) continue;
      const href = a.getAttribute("href") || "";
      if (href === "../") {
        r.className = "up";
        continue;
      }
      const dir = href.endsWith("/");
      if (dir) dirs++;
      else if (/\.(png|jpe?g|webp|gif|svg)$/i.test(href)) imgs++;
      if (big) continue;
      const dc = r.cells[2];
      if (dc) {
        dc.title = dc.textContent || "";
        dc.textContent = CD.dt(dc.title);
      }
      // fancyindex truncates long names in the text; the title attribute has the full one
      const name = a.title || a.textContent || "";
      if (dir) {
        r.className = "d";
        a.textContent = name.replace(/\/$/, "");
      } else {
        const x = name.lastIndexOf(".");
        if (x > 0) {
          a.textContent = name.slice(0, x);
          const s = d.createElement("span");
          s.className = "x";
          s.textContent = name.slice(x);
          a.append(s);
        } else a.textContent = name;
      }
    }
    const up = n && rows[0].className === "up" ? 1 : 0;
    CD.n = n - up;
    CD.big = big;
    if (big) h.classList.add("big");
    const files = CD.n - dirs;
    if (
      !gm &&
      pt === "dir" &&
      !vw &&
      ((files && imgs === files) ||
        /game-data\/global\/[^/]+\/assets\/characters\/[^/]+\/skins\/$/.test(P))
    )
      h.classList.add("gv");
    const c = $("cnt");
    if (c) {
      const parts = [];
      if (dirs)
        parts.push(
          `${dirs.toLocaleString(lang)} ${t(dirs === 1 ? "list.folder" : "list.folders", dirs === 1 ? "folder" : "folders")}`,
        );
      if (files)
        parts.push(
          `${files.toLocaleString(lang)} ${t(files === 1 ? "list.file" : "list.files", files === 1 ? "file" : "files")}`,
        );
      c.textContent = parts.join(", ");
    }
  },
};
window.CD = CD;
if (lang !== "en")
  d.write(
    `<script src="/.theme/v5/i18n/${lang}.${__I18N__[lang]}.js"></script>`,
  );
