// Details panel (aside#details) for plain folder pages: "This folder" when nothing is selected, a
// file's preview, links and facts when one is. The bar and body are Preact markup; selection, keys
// and the phone sheet are plain DOM.
//
// Selection: a plain left click on a file in the list or grid selects it (folders navigate; any
// modifier or middle click keeps normal link behaviour). It lives in the URL hash (#f=<name>), so
// Back clears it and a link to it opens with it selected. Arrow keys move it, Enter opens the raw
// file, Esc closes. At <=860px a selection turns the panel into a bottom sheet (html.sel).
//
// For other extensions (documented in V5-NOTES.md):
//   - `cd:sel` on document, detail {name, href, url, kb} | null, after each selection change
//   - #details #dw: an empty slot above the panel body for page widgets; this extension never touches it
//   - `cd:pins` on document after the pin button changed localStorage cd.pins (pins extension)

import { Fragment, type JSX, render } from "preact";
import type { Ctx } from "../../core/ext/api";
import { t, tn } from "../../core/i18n";
import { onScroll, scroller, sy } from "../../core/scroll";
import { fit } from "../../lib/fit";
import {
  bytes,
  kind,
  type Row,
  ready,
  settle,
  sheetTop,
  shown,
  size,
  ts,
} from "../../lib/rows";
import "./details.css";

const d = document;
const h = d.documentElement;
const svg = (inner: JSX.Element, sm = true) => (
  <svg class={sm ? "i sm" : "i"} viewBox="0 0 24 24" aria-hidden="true">
    {inner}
  </svg>
);
const use = (id: string, sm = true) => (
  <svg class={sm ? "i sm" : "i"} aria-hidden="true">
    <use href={`#i-${id}`} />
  </svg>
);
const STAR = svg(
  <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />,
);
const COPY = svg(
  <>
    <rect x="8" y="8" width="14" height="14" rx="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </>,
);
const DL = svg(
  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
);
const CDN = "https://cdn.communitydragon.org/";

// raw file -> cdn.communitydragon.org endpoint (the ones the mock lists)
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const CDN_RULES: [RegExp, (m: RegExpExecArray) => string][] = [
  [/v1\/champion-icons\/(\d+)\.png$/, (m) => `champion/${m[1]}/square`],
  [/v1\/champions\/(\d+)\.json$/, (m) => `champion/${m[1]}/data`],
  [/v1\/profile-icons\/(\d+)\.jpg$/, (m) => `profile-icon/${m[1]}`],
  [
    /characters\/(\w+)\/skins\/\w+\/images\/\w+_splash_(centered|tile)_(\d+)\.jpg$/,
    (m) =>
      `champion/${cap(m[1])}/${m[2] === "tile" ? "tile" : "splash-art/centered"}/skin/${m[3]}`,
  ],
  [
    /characters\/(\w+)\/hud\/icons2d\/icons_\w+_([qwer])\.png$/,
    (m) => `champion/${cap(m[1])}/ability-icon/${m[2]}`,
  ],
];
function cdnFor(patch: string, p: string): string {
  for (const [re, f] of CDN_RULES) {
    const m = re.exec(p);
    if (m) return `${CDN + patch.replace(/^lol\//, "")}/${f(m)}`;
  }
  return "";
}

export default async function mount(ctx: Ctx) {
  const { CD, route, toast } = ctx;
  // other extensions' buttons for a file (contributes.fileActions): the first that matches is primary
  const acts = ctx
    .contributions("fileActions")
    .map((a) => ({ ...a, re: new RegExp(a.match, "i") }));
  const action = (name: string) => {
    for (const a of acts) {
      const m = a.re.exec(name);
      if (m)
        return {
          ...a,
          href: a.href.replace(/\{(name|\d+)\}/g, (_, k) =>
            encodeURIComponent(k === "name" ? name : m[+k] || ""),
          ),
        };
    }
  };
  const el = d.getElementById("details");
  if (!el) return;
  const panelEl = el;
  const base = location.pathname;
  const abs = (h: string) => location.origin + base + h;
  const all = await ready();
  let sel: Row | null = null;
  let pushed = false;
  let tab = "latest";

  // ---- prefs + panel visibility --------------------------------------------------------------------
  const prefs = () => {
    try {
      return JSON.parse(CD.get("cd.prefs") || "{}") || {};
    } catch {
      return {};
    }
  };
  const panel = (on: boolean, save = true) => {
    h.classList.toggle("dp", on);
    if (save)
      CD.set(
        "cd.prefs",
        JSON.stringify({ ...prefs(), nodet: !on || undefined }),
      );
  };

  // ---- pins (localStorage cd.pins: pathnames, folders end in "/") --------------------------------
  const pins = (): string[] => {
    try {
      return JSON.parse(CD.get("cd.pins") || "[]");
    } catch {
      return [];
    }
  };
  const pinBtn = (p: string) => (
    <button
      type="button"
      class={pins().includes(p) ? "iconbtn pin on" : "iconbtn pin"}
      data-pin={p}
      aria-label={t("details.pin")}
      title={t("details.pin")}
    >
      {STAR}
    </button>
  );

  // ---- shared blocks ---------------------------------------------------------------------------------
  const ver = (() => {
    try {
      return (
        (JSON.parse(CD.get("cd.ver") || "{}") as Record<string, string>)[
          route.patch
        ] || ""
      );
    } catch {
      return "";
    }
  })();
  // a URL in a one-line box: cut on the left (CSS), so the file name at the end stays readable
  const urlText = (u: string, keepHost = false) => (
    <span class="u" title={u}>
      <bdi>
        {keepHost
          ? u.replace(/^https?:\/\//, "")
          : u.replace(/^https?:\/\/[^/]+/, "")}
      </bdi>
    </span>
  );
  const copyBtn = (u: string, label: string) => (
    <button
      type="button"
      class="iconbtn"
      data-cp={u}
      aria-label={label}
      title={label}
    >
      {COPY}
    </button>
  );
  const linkBlock = (u: string) => {
    // latest/pbe (or val/latest) links can be pinned to the version they are on now
    const pin = ver && /^(\w+\/)?(latest|pbe)$/.test(route.patch);
    const link =
      pin && tab === "patch"
        ? u.replace(
            `/${route.patch}/`,
            `/${route.patch.replace(/[^/]+$/, ver)}/`,
          )
        : u;
    return (
      <>
        <h4>{t("details.link")}</h4>
        {pin ? (
          <div class="tabs" role="group">
            <button
              type="button"
              data-tab="latest"
              class={tab !== "patch" ? "on" : ""}
            >
              {t("details.latest")}
            </button>
            <button
              type="button"
              data-tab="patch"
              class={tab === "patch" ? "on" : ""}
            >
              {t("details.patch", { v: ver })}
            </button>
          </div>
        ) : null}
        <div class="urlbox">
          {urlText(link)}
          {copyBtn(link, t("list.copy"))}
        </div>
        {pin ? (
          <p class="hint">
            {t(tab === "patch" ? "details.patchHint" : "details.latestHint")}
          </p>
        ) : null}
      </>
    );
  };
  const head = (title: string, extra: JSX.Element) => (
    <>
      <span class="t">{title}</span>
      {extra}
      <button
        type="button"
        class="iconbtn"
        data-x=""
        aria-label={t("details.close")}
        title={t("details.close")}
      >
        {use("x", false)}
      </button>
    </>
  );
  // CD.dt inside a sentence ("Updated {t}."): relative times ("Vor 9 Stunden") lowercased, dates
  // ("Jan 12") kept; a date that already ends in a period ("19. Nov.") ends the sentence with it
  const when = (k: string, d: string) => {
    let s = CD.dt(d);
    const ago = Date.now() - ts(d);
    if (ago >= 0 && ago < 864e5) s = s.charAt(0).toLowerCase() + s.slice(1);
    return t(k, { t: s }).replace(/\.\.$/, ".");
  };

  render(
    <>
      <div class="dbar" />
      <div class="dbody">
        <div id="dw" />
        <div class="dmain" />
      </div>
    </>,
    el,
  );
  el.hidden = false;
  const bar = el.firstElementChild as HTMLElement;
  const main = el.querySelector(".dmain") as HTMLElement;

  // ---- "This folder" -----------------------------------------------------------------------------------
  function folder(): [JSX.Element, JSX.Element] {
    const name = CD.seg[CD.seg.length - 1] || "/";
    let dirs = 0;
    let tot = 0;
    let newest = "";
    let nt = 0;
    for (const r of all) {
      if (r.dir) dirs++;
      else tot += bytes(r.s);
      const v = ts(r.d);
      if (v > nt) {
        nt = v;
        newest = r.d;
      }
    }
    const files = all.length - dirs;
    const parts = [
      dirs && tn("list.nFolders", dirs),
      files && tn("list.nFiles", files),
    ].filter(Boolean) as string[];
    const items =
      parts.length === 2
        ? t("details.and", { a: parts[0], b: parts[1] })
        : parts[0] || "";
    let sub = items
      ? t(tot ? "details.sumSize" : "details.sum", {
          items,
          size: CD.sz(size(tot)),
        })
      : "";
    if (newest) {
      // that short sentence moves to a new line as one, rather than leaving its date there alone
      const u = when("details.updated", newest).replace(/ /g, "\u00a0");
      sub = sub ? t("details.sentences", { a: sub, b: u }) : u;
    }
    return [
      head(t("details.folder"), pinBtn(base)),
      <>
        <h3>{`${name}/`}</h3>
        <div class="sub num">{sub}</div>
        <div class="dacts">
          <button type="button" class="btn" data-cp={location.origin + base}>
            {COPY}
            {t("list.copy")}
          </button>
        </div>
        {linkBlock(location.origin + base)}
        <p class="hint" style="margin-top:22px">
          {t("details.hint")}
        </p>
      </>,
    ];
  }

  // ---- one file ------------------------------------------------------------------------------------------
  const typeOf = (n: string, k: string) => {
    const x = (/\.(\w+)$/.exec(n)?.[1] || "").toUpperCase();
    if (x === "JSON") return "JSON";
    if (k === "bin") return t("details.prop");
    if (k === "image" || k === "audio" || k === "video" || k === "font")
      return t(`details.${k}`, { x: x === "JPG" ? "JPEG" : x });
    return x ? t("details.typed", { x }) : t("details.file");
  };
  let token = 0;
  // the loaded preview of a text file (or its .bin's JSON), once it is in
  let pvx: JSX.Element | null = null;
  const binJsonOf = (r: Row) =>
    kind(r.n) === "bin" ? all.find((x) => x.n === `${r.n}.json`) : undefined;
  function file(r: Row): [JSX.Element, JSX.Element] {
    const url = abs(r.h);
    const k = kind(r.n);
    const binJson = binJsonOf(r);
    const act = action(r.n);
    const cdn = cdnFor(route.patch, route.prefix + r.n);
    const pv =
      k === "image" ? (
        <img alt="" decoding="async" src={url} />
      ) : k === "audio" ? (
        // biome-ignore lint/a11y/useMediaCaption: a preview of a game file, which has no captions
        <audio controls preload="none" src={url} />
      ) : k === "video" ? (
        // biome-ignore lint/a11y/useMediaCaption: as above
        <video controls preload="metadata" src={url} />
      ) : k === "text" || binJson ? (
        pvx || <pre class="ld" />
      ) : (
        <div class="box">{t("details.nopv")}</div>
      );
    // the name may break before each dot, never inside the extension
    const nm = r.n
      .split(".")
      .flatMap((x, i) => (i ? [<wbr />, `.${x}`] : x ? [x] : []));
    return [
      head(
        t("details.file"),
        <>
          {pinBtn(base + r.h)}
          <a
            class="iconbtn"
            href={url}
            target="_blank"
            rel="noopener"
            aria-label={t("details.open")}
            title={t("details.open")}
          >
            {use("ext")}
          </a>
        </>,
      ),
      <>
        <div
          class={
            k === "image" && /icons/i.test(route.prefix) ? "pv icon" : "pv"
          }
        >
          {pv}
        </div>
        <h3>{nm}</h3>
        <div class="sub num">
          {t("details.sentences", {
            a: t("details.fileSum", { type: typeOf(r.n, k), size: CD.sz(r.s) }),
            b: when("details.modified", r.d),
          })}
        </div>
        <div class="dacts">
          {act ? (
            <>
              <a class="btn primary" href={act.href}>
                {use(act.icon)}
                {ctx.t(act.label, act.en)}
              </a>
              <a class="btn" href={url} download="">
                {DL}
                {t("details.download")}
              </a>
            </>
          ) : (
            <>
              <a class="btn primary" href={url} download="">
                {DL}
                {t("details.download")}
              </a>
              <button type="button" class="btn" data-cp={url}>
                {COPY}
                {t("list.copy")}
              </button>
            </>
          )}
        </div>
        {cdn ? (
          <>
            <h4>{t("details.cdn")}</h4>
            <div class="alsocdn">
              {use("globe")}
              {urlText(cdn, true)}
              {copyBtn(cdn, t("list.copy"))}
            </div>
          </>
        ) : null}
        {linkBlock(url)}
        <h4>{t("details.details")}</h4>
        <dl class="kv num">
          <dt>{t("fileExplorer.size")}</dt>
          <dd>{CD.sz(r.s)}</dd>
          <dt>{t("fileExplorer.modified")}</dt>
          <dd>{CD.dt(r.d, 1)}</dd>
        </dl>
      </>,
    ];
  }
  function preview(r: Row) {
    const binJson = binJsonOf(r);
    if (kind(r.n) !== "text" && !binJson) return;
    const my = ++token;
    const src = binJson || r;
    const done = (x: JSX.Element) => {
      if (my !== token) return;
      pvx = x;
      draw();
    };
    // the fetch, cache and highlighter are a chunk of their own: only text previews need them
    import("./preview")
      .then(({ load, json, text }) =>
        load(abs(src.h), src.d, !!binJson).then((v) => ({ v, json, text })),
      )
      .then(({ v, json, text }) => {
        if (v.c != null)
          return done(
            <div class="box tall">
              <b class="num">{v.c.toLocaleString(CD.lang)}</b>
              {tn("details.objectsN", v.c)}
            </div>,
          );
        const s = v.x || "";
        // the highlighter's markup escapes the file's text
        done(
          <pre
            class=""
            dangerouslySetInnerHTML={{
              __html: /^\s*[[{]/.test(s) ? json(s) : text(s),
            }}
          />,
        );
      })
      .catch(() => done(<div class="box tall">{t("details.nopv")}</div>));
  }

  // each selection or tab is a new panel, its elements as fresh as innerHTML made them (focus does
  // not stay on the last file's buttons); a loaded preview or a pin only updates the one in place
  let gen = 0;
  const draw = () => {
    const [b, m] = sel ? file(sel) : folder();
    render(<Fragment key={gen}>{b}</Fragment>, bar);
    render(<Fragment key={gen}>{m}</Fragment>, main);
  };
  const show = () => {
    gen++;
    draw();
  };

  // ---- selection --------------------------------------------------------------------------------------------
  const st = d.createElement("style");
  d.head.append(st);
  function select(r: Row | null, how: "click" | "kb" | "pop" = "click") {
    if (r === sel) return;
    const had = !!sel;
    sel = r;
    token++;
    pvx = null;
    h.classList.toggle("sel", !!r);
    if (r && !h.classList.contains("dp")) panel(true, false);
    if (how !== "pop") {
      if (r) {
        const u = `${location.pathname}${location.search}#f=${encodeURIComponent(r.n)}`;
        if (had) history.replaceState(history.state, "", u);
        else {
          history.pushState(history.state, "", u);
          pushed = true;
        }
      } else if (pushed) {
        pushed = false;
        history.back();
      } else
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
    }
    const a = r ? JSON.stringify(r.h) : "";
    st.textContent = r
      ? `#list tr:has(a[href=${a}]){background:var(--accent-soft)}html:not(.dark) #list tr:has(a[href=${a}]){background:#fff;box-shadow:var(--edge)}#grid .card[href=${a}] .th{outline:2px solid var(--accent);outline-offset:3px}`
      : "";
    show();
    if (r) preview(r);
    if (r && innerWidth <= 860) panelEl.scrollTop = 0;
    // keyboard moves anywhere; on a phone also taps and Back/Forward, since the sheet opens over
    // the lower part of the list (a #f= link on load is revealed once the page has settled, below)
    if (r && (how === "kb" || innerWidth <= 860)) reveal(r, how === "click");
    d.dispatchEvent(
      new CustomEvent("cd:sel", {
        detail: r
          ? { name: r.n, href: r.h, url: abs(r.h), kb: how === "kb" }
          : null,
      }),
    );
  }
  // keep the selection on screen, above the phone's sheet (the grid extension scrolls its own cards
  // on cd:sel); a tap glides there, keys and links jump
  function reveal(r: Row, glide = false) {
    if (h.classList.contains("gv")) return;
    const vl = d.querySelector<HTMLElement>("#list tbody.vl");
    let y = 0;
    let rh = 38;
    if (vl) {
      const i = shown().indexOf(r);
      rh =
        (vl.querySelector("tr:not([hidden])") as HTMLElement | null)
          ?.offsetHeight || 38;
      y = vl.getBoundingClientRect().top + i * rh;
    } else {
      const tr = d
        .querySelector(`#list a[href=${JSON.stringify(r.h)}]`)
        ?.closest("tr");
      if (!tr) return;
      const b = tr.getBoundingClientRect();
      y = b.top;
      rh = b.height;
    }
    const bot = sheetTop() - 8;
    // scrollTo, not scrollBy: iPhone Safari 26 applies an instant scrollBy of #sc twice
    if (y < 80 || y + rh > bot)
      scroller().scrollTo({
        top: sy() + y - Math.max(80, (80 + bot - rh) / 2),
        behavior:
          glide && !matchMedia("(prefers-reduced-motion:reduce)").matches
            ? "smooth"
            : "instant",
      });
  }
  // ---- the phone's sheet: slides out on close, and its bar drags down to close it ----------------
  const isSheet = () => innerWidth <= 860 && h.classList.contains("sel");
  const still = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  function close() {
    if (!sel) return;
    if (!isSheet() || still()) return select(null);
    const r0 = sel;
    panelEl.style.transition = "transform .22s cubic-bezier(.4,0,1,1)";
    panelEl.style.transform = "translateY(100%)";
    setTimeout(() => {
      panelEl.style.transition = panelEl.style.transform = "";
      if (sel === r0) select(null);
    }, 220);
  }
  let y0 = -1;
  let dy = 0;
  bar.addEventListener(
    "touchstart",
    (e) => {
      if (!isSheet() || e.touches.length > 1) return;
      y0 = e.touches[0].clientY;
      dy = 0;
      panelEl.style.transition = "none";
    },
    { passive: true },
  );
  bar.addEventListener(
    "touchmove",
    (e) => {
      if (y0 < 0) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      panelEl.style.transform = dy ? `translateY(${dy}px)` : "";
    },
    { passive: true },
  );
  const drop = () => {
    if (y0 < 0) return;
    y0 = -1;
    if (dy > 80) return close();
    // not far enough: back up
    panelEl.style.transition = "transform .2s ease-out";
    panelEl.style.transform = "";
  };
  bar.addEventListener("touchend", drop);
  bar.addEventListener("touchcancel", drop);

  const fromHash = () => {
    const m = /^#f=(.+)$/.exec(location.hash);
    if (!m) return null;
    let n = m[1];
    try {
      n = decodeURIComponent(n);
    } catch {}
    return all.find((r) => !r.dir && r.n === n) || null;
  };

  // ---- events ---------------------------------------------------------------------------------------------------
  d.addEventListener("click", (e) => {
    const tg = e.target as Element;
    // panel buttons
    const b = tg.closest?.(
      "#details [data-cp],#details [data-pin],#details [data-x],#details [data-tab],.panelbtn",
    );
    if (b) {
      const ds = (b as HTMLElement).dataset;
      if (ds.cp)
        navigator.clipboard?.writeText(ds.cp).then(
          () => toast(t("list.copied")),
          () => {},
        );
      else if (ds.pin) {
        const p = ds.pin;
        const l = pins();
        const on = !l.includes(p);
        CD.set(
          "cd.pins",
          JSON.stringify(on ? [...l, p] : l.filter((x) => x !== p)),
        );
        draw();
        d.dispatchEvent(new CustomEvent("cd:pins"));
        toast(t(on ? "pins.on" : "pins.off"));
      } else if (ds.tab) {
        tab = ds.tab;
        show();
      } else if ("x" in ds) {
        if (sel) close();
        else panel(false);
      } else panel(!h.classList.contains("dp"));
      return;
    }
    // file links in the list and grid
    const me = e as MouseEvent;
    if (
      e.defaultPrevented ||
      me.button ||
      me.metaKey ||
      me.ctrlKey ||
      me.shiftKey ||
      me.altKey
    )
      return;
    const a = tg.closest?.("#list tbody a[href],#grid a[href]");
    const href = a?.getAttribute("href");
    // folders (also "x/?C=M&O=A" on a sorted listing) navigate
    const r = href ? all.find((x) => x.h === href) : undefined;
    if (!r || r.dir) return;
    e.preventDefault();
    select(sel === r ? null : r);
  });
  addEventListener("popstate", () => {
    pushed = false;
    select(fromHash(), "pop");
  });
  d.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const tg = e.target as Element;
    const typing = tg.closest?.("input,textarea,select,[contenteditable]");
    if (
      d.querySelector("dialog[open]") ||
      d.getElementById("searchRoot")?.childElementCount
    )
      return;
    if (e.key === "Escape") {
      if (typing) (typing as HTMLElement).blur();
      else if (sel) close();
      return;
    }
    if (!sel || typing) return;
    if (e.key === "Enter") {
      if (tg.closest("a,button")) return;
      location.href = abs(sel.h);
      return;
    }
    const grid = h.classList.contains("gv");
    const cols = (grid && Number(d.getElementById("grid")?.dataset.cols)) || 1;
    const step =
      e.key === "ArrowDown"
        ? cols
        : e.key === "ArrowUp"
          ? -cols
          : e.key === "ArrowRight"
            ? 1
            : e.key === "ArrowLeft"
              ? -1
              : 0;
    if (!step) return;
    e.preventDefault();
    const list = shown();
    const i = list.indexOf(sel);
    // skip folders: walk in the step's direction until a file
    for (let j = i + step; j >= 0 && j < list.length; j += Math.sign(step))
      if (
        !list[j].dir &&
        (Math.abs(step) === 1 || (j - i) % cols === 0 || j === i + step)
      ) {
        select(list[j], "kb");
        return;
      }
  });
  // a filtered-out selection stays selected (it is still in the URL); nothing to do on cd:filter

  // phones: once the pathbar has gone under the nav, the folder toolbar (filter, list/grid) sticks
  // there (html.tbs, details.css) and slides in while scrolling back up (html.tbv), so the filter is a
  // flick away deep in a long folder; reading on down, it keeps out of the way
  const pb = d.querySelector("#center > .pathbar");
  const filt = d.getElementById("filt");
  if (pb) {
    let y0 = sy();
    new IntersectionObserver(
      ([e]) => {
        const on = !e.isIntersecting && e.boundingClientRect.top < 60;
        h.classList.toggle("tbs", on);
        if (!on) h.classList.remove("tbv");
      },
      { rootMargin: "-60px 0px 0px" },
    ).observe(pb);
    onScroll(() => {
      const y = sy();
      if (Math.abs(y - y0) < 12) return;
      h.classList.toggle(
        "tbv",
        h.classList.contains("tbs") &&
          !h.classList.contains("sel") &&
          (y < y0 || d.activeElement === filt),
      );
      y0 = y;
    });
  }

  const first = fromHash();
  if (first) {
    sel = null;
    // a shared #f= link: select without a new history entry, and keep it in view while the page
    // around it is still building (the grid extension brings its own card in)
    select(first, "pop");
    settle(() => sel === first && reveal(first));
  } else show();
  // boot.ts held the sheet spacer for a #f= link; html.sel carries it from here (or nothing matched)
  h.classList.remove("fsel");
  fit();
}
