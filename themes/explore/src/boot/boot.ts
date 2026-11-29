// Inline in <head> of nginx-before.html (minified at build time, ~2 KB).
// Runs before <body> exists, so everything decided here is in place for the first paint:
//   - html classes: js, dark, pt-<page type>, g-<game>, p-compact, p-noart, nn (notice hidden)
//   - the locale; non-English locales document.write() a blocking dictionary script
//   - window.CD with small helpers that inline <script>CD.x()</script> calls in the shell use
// Keep it dependency-free and small: every byte here is on every page.
export {};

declare const __I18N__: Record<string, string>; // lang -> dictionary file hash
declare const __IMG__: Record<string, string>;
/** scripts/ext.ts bootDefine(): extensions off by default (d) and required (q), the <html> classes
 *  (r) and views (v) that belong to one */
declare const __EXT__: {
  d: string[];
  q: string[];
  r: Record<string, string>;
  v: Record<string, string>;
};
// written out by scripts/games.ts bootSource() before esbuild sees this file, from each game's
// manifest (contributes.game): hero art positions (art-<game>), accent colours, the main game's id,
// a regex matching a game's root segment, whether game root r has path views, the view a folder f
// (under <root>/<channel>/, with its closing "/") opens ("" for none), and whether a cd.ver key
// ("lol/pbe") is a channel other than latest
declare const __ART__: Record<string, string>;
declare const __COLOR__: Record<string, string>;
declare const __MAIN__: string;
declare const __GR__: RegExp;
declare function __VIEW_GAME__(r: string): boolean;
declare function __VIEW__(r: string, f: string): string;
declare function __CHAN__(k: string): boolean;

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

// iOS Safari ignores user-scalable=no; turning down its own pinch gesture is what stops the zoom.
for (const t of ["gesturestart", "gesturechange", "gestureend"])
  d.addEventListener(t, (e) => e.preventDefault(), { passive: false });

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
// special views on a folder URL (?view=cdn, ?bin=ahri.bin); the extension for it is chosen in core/route.ts
const bin = Q.get("bin") || "";
let vw = (Q.get("view") || (bin ? "bin" : "")).replace(/\W/g, "");
// hero art position per game (art-<game>): every page under a game root other than the main one's
// (and a coming-soon page, when a game is announced before it is exported)
const ART: Record<string, string> = __ART__;
// every game is served from its own root: /lol/latest/…, /val/latest/…, /tft/18.7.0/…
const GR = __GR__;
const r0 = GR.test(seg[0]) ? seg[0] : "";
// gr: the root of a game other than the main one (its own art and export versions, no League blocks)
const gr = r0 === __MAIN__ ? "" : r0;
// segments below the game root: [channel, ...folders]
const ps = r0 ? seg.slice(1) : seg;
const CH = /^(latest|pbe|\d+(?:\.\d+)+)$/;
const MON = "JanFebMarAprMayJunJulAugSepOctNovDec";
const COLOR: Record<string, string> = __COLOR__;
let pt = "dir" as PageType;
const g = gr || __MAIN__;
// path views: a game's folders that open as a view (core/route.ts loads its extension; the game's
// manifest lists them), decided here so html.vw-* hides the listing from the first paint.
// ?view=files is a view's plain listing.
if (!vw && __VIEW_GAME__(r0) && CH.test(ps[0] || "")) {
  const f = `${ps.slice(1).join("/")}/`;
  vw = __VIEW__(r0, f);
}
if (vw === "files") vw = "";
// extensions that are off for this page (CD.xo): the user's switches (Settings, cd.ext {"<id>":0|1})
// over the defaults; a required one never is. A view whose extension is off is the plain listing,
// and the classes that reserve an off one's space (cls, below) are never set.
const xo: Record<string, 1> = {};
{
  let u: Record<string, number> = {};
  try {
    u = JSON.parse(get("cd.ext") || "{}") || {};
  } catch {}
  for (const x of __EXT__.d) if (u[x] !== 1) xo[x] = 1;
  for (const x in u) if (u[x] === 0 && !__EXT__.q.includes(x)) xo[x] = 1;
}
if (xo[__EXT__.v[vw]]) vw = "";
// a tool view (?view=cdn, ?view=docs, ?bin=) is a "dir" page wherever it is opened.
// 404.html (nginx error_page, served at the missing URL) sets window.CD404 before this runs.
let rd = false;
if ((window as { CD404?: number }).CD404) {
  pt = "nf";
  vw = "";
} else if (P === "/" && !vw) {
  // a coming-soon link from before the game was exported (/?game=lor): it has its own root now.
  // stop() ends the parse here, so none of the home page's CSS, core, analytics, ads or images
  // load (it also aborts what the preload scanner already asked for). Nothing below may
  // document.write: that would open a new document and cancel the redirect.
  rd = GR.test(q);
  if (rd) {
    stop();
    location.replace(`/${q}/`);
  }
  pt = "home";
} else if (!vw && r0 && ps.length < 2 && (!ps[0] || CH.test(ps[0])))
  pt = "game";

// ---- theme + prefs -----------------------------------------------------------------------
const theme = get("cd.theme");
const dark =
  theme === "dark" ||
  (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
// the shell declares light (the page without JS); a dark page says so before it paints, so Chrome's
// address bar and the canvas before the CSS match the page, not the system (setDark and seo.ts keep
// them in step). iPhone Safari 26 ignores both for its bars: main.css (html.edge) handles those
if (dark)
  for (const m of d.querySelectorAll<HTMLMetaElement>(
    "meta[name=color-scheme],meta[name=theme-color]",
  ))
    m.content = m.name === "color-scheme" ? "dark" : "#000";
let prefs: {
  compact?: boolean;
  noart?: boolean;
  view?: string;
  nodet?: boolean;
} = {};
try {
  prefs = JSON.parse(get("cd.prefs") || "{}") || {};
} catch {}
// ?view=grid|list is a display mode of the plain listing, not a view: html.gv (grid extension).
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
// a view folded to its Files tab (champion/kit.tsx Frame) shows the listing under its tabs
if (vw && get(`cd.vw.${vw}`) === "files") cls.push("vf");
// auto mode (no ?view=, no saved pref): skin folders, and image folders CD.e found before (cd.gv),
// start as a grid; CD.e decides a first visit
const ag = !gm && pt === "dir" && !vw;
if (
  gm === "grid" ||
  (ag &&
    (/game-data\/global\/[^/]+\/assets\/characters\/[^/]+\/skins\/$/.test(P) ||
      (get("cd.gv") || "").split("\n").includes(P)))
)
  cls.push("gv");
// a game's root (/lol/, /tft/, /val/): the landing block lists every version, so the plain
// listing is hidden
if (pt === "game" && !ps[0]) cls.push("lroot");
// details panel column (filled by the details extension); the panel button / x toggles cd.prefs.nodet
if (pt === "dir" && !vw && !prefs.nodet) cls.push("dp");
// a shared #f= link opens the phone sheet; its spacer under the list (main.css .fsel) is there from
// the first paint, so selecting the file later moves nothing. The details extension drops the class
if (pt === "dir" && !vw && /^#f=./.test(location.hash)) cls.push("fsel");
if (dark) cls.push("dark");
if (prefs.compact) cls.push("p-compact");
if (prefs.noart) cls.push("p-noart");
if (Date.now() - Number(get("cd.notice") || 0) < 14 * 864e5) cls.push("nn");
// x-<id>: an extension is off (CSS hides what would open it)
for (const x in xo) cls.push(`x-${x}`);
h.className = cls.filter((c) => !xo[__EXT__.r[c]]).join(" ");
h.style.setProperty("--g", COLOR[g]);
// iPhone Safari 26+, in the browser: main.css (html.edge) keeps the window's scroll native and
// lays the nav out so its blur reaches behind the status bar (#nx, #no, #nw).
{
  const ua = navigator.userAgent;
  const v = +(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
  if (
    /iPhone|iPod/.test(ua) &&
    /Safari\//.test(ua) &&
    v >= 26 &&
    !(
      matchMedia("(display-mode:standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone
    )
  )
    h.classList.add("edge");
}

// the hero <img> gets its src from CD.h() in <body>; start the download now, from <head>
const art = rd || prefs.noart ? "" : gr ? __IMG__[`art-${g}`] : __IMG__.hero;
if (art) {
  const l = d.createElement("link");
  l.rel = "preload";
  l.as = "image";
  l.href = art;
  l.setAttribute("fetchpriority", "high");
  d.head.append(l);
}

// ---- locale ------------------------------------------------------------------------------
// A language is any src/i18n/locales/<tag>.json (__I18N__ has every one but en). A browser tag
// matches in full first, then Chinese by script/region (Hant, TW, HK, MO -> zh-TW, the rest ->
// zh-CN), Portuguese -> pt-BR, else its base language. cd.lang (Settings) wins; an old "zh" maps on.
const ok = (l: string) => l === "en" || !!__I18N__[l];
const pick = (l: string) => {
  if (ok(l)) return l;
  const b = l.split(/[-_]/)[0].toLowerCase();
  const m =
    b === "zh"
      ? /^zh[-_](hant|tw|hk|mo)/i.test(l)
        ? "zh-TW"
        : "zh-CN"
      : b === "pt"
        ? "pt-BR"
        : b;
  return ok(m) ? m : "";
};
const saved = get("cd.lang");
let lang = saved ? pick(saved) : "";
if (lang && lang !== saved) set("cd.lang", lang);
if (!lang)
  for (const l of navigator.languages || [navigator.language]) {
    lang = pick(l);
    if (lang) break;
  }
lang ||= "en";
h.lang = lang;

// listing dates and sizes (CD.dt, CD.sz): formatters made once, on first use. One per row cost
// ~0.25 ms each, most of CD.e's time on a 2k-row folder
let rtf: Intl.RelativeTimeFormat | undefined;
let DF: Intl.DateTimeFormat | undefined;
const DS: Intl.DateTimeFormat[] = [];
let dec = "";
const t = (k: string, en: string) => CD.L?.[k] || en;
const f = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
let pr: Intl.PluralRules | undefined;
// plural: k.<Intl.PluralRules category> (k.one, k.few…), then k.other, then the English pair
const tn = (k: string, n: number, one: string, other: string) => {
  const L = CD.L || {};
  pr ||= new Intl.PluralRules(lang);
  return f(
    L[`${k}.${pr.select(n)}`] || L[`${k}.other`] || (n === 1 ? one : other),
    { n: n.toLocaleString(lang) },
  );
};
const scope = () =>
  seg[0]
    ? `<span class="scope">${esc(r0 ? `${r0}/${CH.test(ps[0]) ? ps[0] : "latest"}` : seg[0])}</span>`
    : "";
// cd.ver key of a channel: "lol/latest", "val/latest"; the main game's outside a game root
const vk = (c: string) => `${r0 || __MAIN__}/${c}`;
// crumbs: the bar's width at the last fold, and the observer that refolds when it changes
let cw = 0;
let ro: ResizeObserver | undefined;
// a file name: a long one is cut in the middle of the stem. The head gives way (its ellipsis); the
// stem's last characters (a closing number, else 6) and the extension stay, so foo_v1.png and
// foo_v2.png, foo.bin and foo.bin.json still differ. The vlist extension names its rows with it too.
const nm = (a: HTMLElement, n: string) => {
  const x = n.lastIndexOf(".");
  if (x < 1) {
    a.textContent = n;
    return;
  }
  const s = n.slice(0, x);
  const k = Math.max(
    0,
    x - Math.max(6, (/\d{0,8}$/.exec(s) as RegExpExecArray)[0].length),
  );
  const sp = (c: string, t: string) => {
    const e = d.createElement("span");
    e.className = c;
    e.textContent = t;
    return e;
  };
  a.replaceChildren(
    sp("b", s.slice(0, k)),
    sp("t", s.slice(k)),
    sp("x", n.slice(x)),
  );
};
// listing rows, formatted in order while nginx streams them (lo, started by CD.c) and the rest by
// CD.e: ek rows done, dirs and image files among them. A folder over 3000 rows is windowed by the
// vlist extension, which formats its rows itself; only its first 3000 are done here.
let ek = 0;
let dirs = 0;
let imgs = 0;
let lo: MutationObserver | undefined;
const er = (rows: HTMLCollectionOf<HTMLTableRowElement>, end: number) => {
  for (; ek < end; ek++) {
    const r = rows[ek];
    const a = r.cells[0]?.firstElementChild as HTMLAnchorElement | null;
    if (!a) continue;
    // a sorted listing (?C=M&O=A) carries its order into the folder links ("x/?C=M&O=A"):
    // tests read the path alone
    const href = (a.getAttribute("href") || "").split("?")[0];
    if (href === "../") {
      r.className = "up";
      // nginx's English text becomes the label too (copy, find in page); the shown one is CSS
      // (--t-up), and aria-label keeps that ::after out of the accessible name
      a.textContent = a.ariaLabel = t("list.parent", "Parent folder");
      continue;
    }
    const dir = href.endsWith("/");
    if (dir) {
      dirs++;
      r.className = "d";
    } else if (/\.(png|jpe?g|webp|gif|svg)$/i.test(href)) imgs++;
    if (ek > 3000) continue;
    // nginx's own size and date text stay in data-s / data-d (details/rows.ts reads them)
    const sc = r.cells[1];
    if (sc && lang !== "en") {
      sc.dataset.s = sc.textContent || "";
      sc.textContent = CD.sz(sc.dataset.s);
    }
    const dc = r.cells[2];
    if (dc) {
      const v = dc.textContent || "";
      dc.dataset.d = v;
      dc.title = CD.dt(v, 1);
      dc.textContent = CD.dt(v);
    }
    // fancyindex truncates long names in the text; the title attribute has the full one
    const name = a.title || a.textContent || "";
    if (dir) a.textContent = name.replace(/\/$/, "");
    else nm(a, name);
  }
};

const CD: CDGlobal = {
  pt,
  g,
  gr,
  r: r0,
  vw,
  xo,
  lang,
  seg,
  n: 0,
  big: false,
  t,
  f,
  tn,
  get,
  set,
  nm,

  // hero classes (its height and layout): inline right after <section class=hero>, before its
  // content is parsed, so a paint while the document is still streaming has the final hero box
  hk() {
    const hero = $("hero");
    hero.classList.toggle("home", pt !== "dir");
    if (pt === "nf") hero.classList.add("soon");
    if (pt === "nf") hero.classList.add("nf");
    if (gr) {
      hero.classList.add("gart");
      hero.style.setProperty("--ap", ART[g]);
    }
  },

  // hero art, heading and blurb. Inline right after </section class=hero>. Until it adds .hd the
  // hero's content stays hidden (main.css), so a paint mid-stream never shows the shell's text
  h() {
    const hero = $("hero");
    try {
      // .ok shows the art (main.css fades it in): on load, or at once when it is already decoded
      if (art) {
        const im = $("heroImg") as HTMLImageElement;
        const ok = () => im.classList.add("ok");
        im.onload = ok;
        im.src = art;
        if (im.complete && im.naturalWidth) ok();
      }
      const h1 = $("heroH1");
      if (pt === "game") {
        h1.textContent = t(`games.${g}`, h1.dataset[g] || "");
      }
      const p = $("heroP");
      const pk = pt === "home" ? "hub" : pt === "game" ? g : "";
      p.textContent = pk ? t(`hero.${pk}`, p.dataset[pk] || "") : "";
      if (pt === "nf") {
        const nfa = $("nfacts").dataset;
        h1.textContent = t("nf.title", nfa.title || "");
        p.textContent = t("nf.text", nfa.text || "");
        // the address (parent folder kept, the rest marked) and the search button's label are final
        // at first paint; the nf extension only moves the mark once its HEAD probe finds a closer folder.
        // A narrow box folds it after a "/" (the <wbr>s), not inside a folder's name
        const n = Math.max(seg.length - 1, 0);
        const wb = (s: string) => esc(s).replace(/\//g, "/<wbr>");
        const ok = d.createElement("span");
        ok.className = "ok";
        ok.innerHTML = wb(`/${seg.slice(0, n).join("/")}${n ? "/" : ""}`);
        const mk = d.createElement("mark");
        mk.innerHTML = wb(
          seg.slice(n).join("/") + (P.endsWith("/") && seg.length ? "/" : ""),
        );
        $("nfPath").replaceChildren(ok, mk);
        $("nfQ").textContent = seg.length
          ? f(t("nf.search", "Search for {name}"), { name: seg[n] })
          : t("search.label", "Search");
      }
      // tool views: title from tools.<view>, blurb from views.<view>; English in data-v<view>
      const vt = vw && h1.dataset[`v${vw}`];
      if (vt) {
        h1.textContent = t(`tools.${vw}`, vt);
        p.textContent = t(`views.${vw}`, p.dataset[`v${vw}`] || "");
      }
      CD.s();
    } finally {
      hero.classList.add("hd");
    }
  },

  // search control labels (hero + nav)
  s() {
    const hs = $("heroQ");
    const ms = $("miniQ");
    // outside a patch search looks in the home channel, LoL's latest: say that, not "every game"
    const lol = esc(t("search.game", "Search LoL files, e.g. ahri.bin"));
    const inS = seg[0]
      ? f(esc(t("search.in", "Search in {scope}")), { scope: scope() })
      : lol;
    if (hs)
      hs.innerHTML =
        pt === "home" || (pt === "game" && !gr && !ps[0]) ? lol : inS;
    if (ms)
      ms.innerHTML = pt === "home" ? esc(t("search.label", "Search")) : inS;
    // the shortcut hint: the Command key on Apple keyboards, else Ctrl in this language (Strg K)
    const kk = /Mac|iP/.test(navigator.platform)
      ? "⌘K"
      : t("search.ctrlK", "Ctrl K");
    d.querySelectorAll(".kk").forEach((k) => {
      k.textContent = kk;
    });
  },

  // fill [data-ver] from the cache core refreshes: a channel of this page's game ("latest", "pbe")
  // or a full key ("tft/latest"). Inline after blocks that use it.
  v() {
    const v = JSON.parse(get("cd.ver") || "{}") as Record<string, string>;
    // a channel pill's value that arrives after first paint (a first visit's fetch) is marked to fade in
    const late = d.readyState !== "loading";
    d.querySelectorAll<HTMLElement>("[data-ver]").forEach((e) => {
      const k = e.dataset.ver as string;
      const s = v[k.includes("/") ? k : vk(k)] || "";
      if (late && s && !e.textContent && e.classList.contains("v"))
        e.classList.add("in");
      e.textContent = s;
    });
    d.querySelector(`[data-ch="${ps[0]}"]`)?.classList.add("on");
  },

  // breadcrumbs + JSON link. Inline right after the pathbar. The patch segment opens the patch
  // popover (#patchpop, filled by core). One line always: while the last crumb would be cut, the
  // middle folds into one "…" link, one more folder at a time (again whenever the bar's width changes);
  // fully folded and still cut, the patch drops its version (.nv), then the game crumb goes (.ng)
  c() {
    const nav = $("crumbs");
    const n = seg.length;
    const fresh = nav.querySelector(".v:empty");
    const m = Math.max(0, n - 3);
    const draw = (k: number) => {
      nav.classList.toggle("nv", k > m);
      nav.classList.toggle("ng", k > m + 1);
      k = Math.min(k, m);
      let href = "/";
      let html = n
        ? ""
        : `<span class="seg cur">${esc(t("list.root", "All patches"))}</span>`;
      seg.forEach((s, i) => {
        href += `${encodeURIComponent(s)}/`;
        const last = i === n - 1 && !bin;
        if (i) {
          if (i > 1 && i < k + 2) {
            if (i === k + 1)
              html += `<span class="sep">/</span><a class="seg" href="${href}" title="${esc(seg.slice(2, k + 2).join("/"))}">…</a>`;
            return;
          }
          html += '<span class="sep">/</span>';
        }
        if (i === (r0 ? 1 : 0) && CH.test(s)) {
          const v = (
            JSON.parse(get("cd.ver") || "{}") as Record<string, string>
          )[vk(s)];
          // a channel's version arrives after a first visit: its slot is held (a skeleton) and fades in
          html += `<button class="patch${last ? " cur" : ""}" popovertarget="patchpop" aria-haspopup="true">${esc(s)}${v || s === "latest" || __CHAN__(vk(s)) ? `<span class="v${v && fresh ? " in" : ""}">${esc(v || "")}</span>` : ""}<svg class="i sm"><use href="#i-down"/></svg></button>`;
        } else
          html += last
            ? `<span class="seg cur">${esc(s)}</span>`
            : `<a class="seg" href="${href}">${esc(s)}</a>`;
      });
      // the BIN viewer is a file inside the folder: one more crumb
      if (bin)
        html += `<span class="sep">/</span><span class="seg cur">${esc(bin)}</span>`;
      nav.innerHTML = html;
    };
    const cut = () => {
      const l = nav.lastElementChild as HTMLElement;
      return l && l.scrollWidth > l.clientWidth;
    };
    const fold = () => {
      let k = 0;
      draw(k);
      while (cut() && k < m + (r0 && n > 1 ? 2 : 1)) draw(++k);
      return cut();
    };
    // fully folded and still cut (the two actions beside it: a 280px phone, or the BIN viewer in the
    // column beside the details card), the actions go under the crumbs (main.css .wrapped), which fold
    // again for the row they now have to themselves: the folder or file it is on reads whole
    const bar = nav.parentElement as HTMLElement;
    bar.classList.remove("wrapped");
    if (fold()) {
      bar.classList.add("wrapped");
      fold();
    }
    cw = nav.clientWidth;
    if (!ro) {
      ro = new ResizeObserver(() => cw !== nav.clientWidth && CD.c());
      ro.observe(nav);
    }
    ($("jsonA") as HTMLAnchorElement).href = `/json${P}`;
    // rows are formatted as they arrive, all but the last (it may still be streaming), before the
    // browser paints them: no raw nginx row ever shows. CD.e stops this.
    if (!lo && pt === "dir") {
      lo = new MutationObserver(() => {
        const tb = d.querySelector("#list tbody") as HTMLTableSectionElement;
        if (tb) er(tb.rows, tb.rows.length - 1);
      });
      lo.observe($("center"), { childList: true, subtree: true });
    }
  },

  // nginx dates are "2026-Nov-18 07:24" in UTC. Shown as "3 hours ago" within a day,
  // "25 Jul" this year, "11 Jan 2025" before that; with `full`, the date and time in UTC (titles).
  dt(s, full) {
    const m = /^(\d{4})-(\w{3})-(\d\d) (\d\d):(\d\d)$/.exec(s);
    if (!m) return s;
    const ts = Date.UTC(+m[1], MON.indexOf(m[2]) / 3, +m[3], +m[4], +m[5]);
    // "25 Jul" rather than the US "Jul 25" for English, in titles as in the column
    const gb = lang === "en" ? "en-GB" : lang;
    // Intl places the zone ("UTC") where the language puts it
    if (full) {
      DF ||= new Intl.DateTimeFormat(gb, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "UTC",
        timeZoneName: "short",
      });
      return DF.format(ts).replace(/\bSept\b(?!\.)/, "Sep");
    }
    const ago = Date.now() - ts;
    if (ago >= 0 && ago < 864e5) {
      const hrs = Math.floor(ago / 36e5);
      rtf ||= new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
      return rtf.format(
        hrs ? -hrs : -Math.max(1, Math.floor(ago / 6e4)),
        hrs ? "hour" : "minute",
      );
    }
    const y = +(+m[1] !== new Date().getUTCFullYear());
    // the day in UTC, as the title's
    DS[y] ||= new Intl.DateTimeFormat(gb, {
      day: "numeric",
      month: "short",
      year: y ? "numeric" : undefined,
      timeZone: "UTC",
    });
    // en-GB's September is "Sept", one letter longer than every other month
    return DS[y].format(ts).replace(/\bSept\b(?!\.)/, "Sep");
  },

  // listing: mark rows, split extensions, count. Inline as the first thing in nginx-after.html.
  e() {
    CD.T?.();
    lo?.disconnect();
    const tb = d.querySelector("#list tbody") as HTMLTableSectionElement | null;
    if (!tb) return;
    const rows = tb.rows;
    const n = rows.length;
    const big = n > 3000;
    er(rows, n);
    const up = n && rows[0].className === "up" ? 1 : 0;
    CD.n = n - up;
    CD.big = big;
    if (big) h.classList.add("big");
    const files = CD.n - dirs;
    // folders alone: phones show their dates in the one value column, not their (blank) sizes
    if (dirs && !files) h.classList.add("od");
    // the all-images verdict is kept per folder (cd.gv, the last 60) so that boot starts the next
    // visit as a grid, rather than switching after the list has painted
    if (ag) {
      const k = (get("cd.gv") || "").split("\n");
      const was = k.includes(P);
      const g = !!files && imgs === files;
      if (g) h.classList.add("gv");
      else if (was) h.classList.remove("gv");
      if (g !== was)
        set(
          "cd.gv",
          (g ? [P, ...k] : k.filter((x) => x !== P)).slice(0, 60).join("\n") ||
            null,
        );
    }
    const c = $("cnt");
    if (c) {
      const p = [
        dirs && tn("list.nFolders", dirs, "{n} folder", "{n} folders"),
        files && tn("list.nFiles", files, "{n} file", "{n} files"),
      ].filter(Boolean);
      c.textContent = p[1]
        ? f(t("list.both", "{a}, {b}"), { a: p[0], b: p[1] })
        : p[0] || "";
    }
    // column heads (nginx: label = ascending, arrow = descending; labels shown through CSS --t-*).
    // The active column is marked and its label flips the order (the sort extension sorts in place).
    const so = Q.get("O") === "D";
    d.querySelectorAll<HTMLElement>("#list th").forEach((th, i) => {
      const [a, b] = th.querySelectorAll("a");
      if (!b) return;
      a.textContent = a.ariaLabel = t(
        `fileExplorer.${["name", "size", "modified"][i]}`,
        ["Name", "Size", "Modified"][i],
      );
      b.ariaHidden = "true";
      b.tabIndex = -1;
      if (a.search.includes(`C=${Q.get("C") || "N"}`)) {
        th.ariaSort = so ? "descending" : "ascending";
        th.className = so ? "on dsc" : "on";
        if (so) b.href = a.href;
        else a.href = b.href;
      }
    });
  },
  // nginx's size text ("602.3 KiB") in the UI language: its decimal sign, unit names from list.units
  sz(s) {
    const m = /^([\d.]+) (\w+)$/.exec(s);
    if (!m) return s;
    dec ||= (1.5).toLocaleString(lang)[1];
    return `${m[1].replace(".", dec)} ${t(`list.units.${m[2]}`, m[2])}`;
  },
};
window.CD = CD;
// plus the notice / 404 strings (<lang>.n.<hash>.js) where they show: the 404 page, and listing
// and game pages until the notice is hidden. One write, so both are fetched in parallel.
if (lang !== "en" && !rd) {
  const u = `/.theme/v5/i18n/${lang}.`;
  const s = (f: string) =>
    `<script src="${u}${f}${__I18N__[lang]}.js"></script>`;
  d.write(
    s("") +
      (pt === "nf" || (pt !== "home" && !cls.includes("nn")) ? s("n.") : ""),
  );
}
