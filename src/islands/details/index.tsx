// Details panel (aside#details) for plain folder pages: "This folder" when nothing is selected, a
// file's preview, links and facts when one is. Plain DOM + small HTML strings: no framework needed.
//
// Selection: a plain left click on a file in the list or grid selects it (folders navigate; any
// modifier or middle click keeps normal link behaviour). It lives in the URL hash (#f=<name>), so
// Back clears it and a link to it opens with it selected. Arrow keys move it, Enter opens the raw
// file, Esc closes. At <=860px a selection turns the panel into a bottom sheet (html.sel).
//
// Hooks for other islands (documented in V5-NOTES.md):
//   - `cd:sel` on document, detail {name, href, url, kb} | null, after each selection change
//   - #details #dw: an empty slot above the panel body for page widgets; this island never touches it
//   - `cd:pins` on document after the pin button changed localStorage cd.pins (pins island)
import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import "./details.css";
import { bytes, kind, type Row, ready, shown, size, ts } from "./rows";

const d = document;
const h = d.documentElement;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (inner: string, sm = true) =>
  `<svg class="i${sm ? " sm" : ""}" viewBox="0 0 24 24" aria-hidden=true>${inner}</svg>`;
const use = (id: string, sm = true) =>
  `<svg class="i${sm ? " sm" : ""}" aria-hidden=true><use href="#i-${id}"/></svg>`;
const STAR = svg(
  '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
);
const COPY = svg(
  '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
);
const DL = svg(
  '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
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

export default async function mount({ CD, route, toast }: IslandCtx) {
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
  const pinBtn = (p: string) =>
    `<button class="iconbtn pin${pins().includes(p) ? " on" : ""}" data-pin="${esc(p)}" aria-label="${esc(t("details.pin"))}" title="${esc(t("details.pin"))}">${STAR}</button>`;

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
  const tail = (s: string, n: number) =>
    s.length > n ? `…${s.slice(s.length - n + 1)}` : s;
  const copyBtn = (u: string, label: string) =>
    `<button class=iconbtn data-cp="${esc(u)}" aria-label="${esc(label)}" title="${esc(label)}">${COPY}</button>`;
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
    return `<h4>${esc(t("details.link"))}</h4>${
      pin
        ? `<div class=tabs role=group><button data-tab=latest class="${tab !== "patch" ? "on" : ""}">${esc(t("details.latest"))}</button><button data-tab=patch class="${tab === "patch" ? "on" : ""}">${esc(t("details.patch", { v: ver }))}</button></div>`
        : ""
    }<div class=urlbox><span class=u title="${esc(link)}">${esc(tail(link.replace(/^https?:\/\//, ""), 40))}</span>${copyBtn(link, t("list.copy"))}</div>${
      pin
        ? `<p class=hint>${esc(t(tab === "patch" ? "details.patchHint" : "details.latestHint"))}</p>`
        : ""
    }`;
  };
  const head = (title: string, extra: string) =>
    `<span class=t>${esc(title)}</span>${extra}<button class=iconbtn data-x aria-label="${esc(t("details.close"))}" title="${esc(t("details.close"))}">${use("x", false)}</button>`;
  const fullDate = (s: string) => {
    const v = ts(s);
    return v
      ? `${new Date(v).toLocaleString(CD.lang, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC`
      : s;
  };
  // CD.dt inside a sentence: relative times ("Vor 9 Stunden") lowercased, dates ("Jan 12") kept
  const when = (d: string) => {
    const s = CD.dt(d);
    const ago = Date.now() - ts(d);
    return ago >= 0 && ago < 864e5 ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  };
  const plural = (n: number, one: string, many: string) =>
    `${n.toLocaleString(CD.lang)} ${t(n === 1 ? one : many)}`;

  el.innerHTML =
    "<div class=dbar></div><div class=dbody><div id=dw></div><div class=dmain></div></div>";
  el.hidden = false;
  const bar = el.firstElementChild as HTMLElement;
  const main = el.querySelector(".dmain") as HTMLElement;

  // ---- "This folder" -----------------------------------------------------------------------------------
  function folder() {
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
      dirs && plural(dirs, "list.folder", "list.folders"),
      files && plural(files, "list.file", "list.files"),
    ].filter(Boolean) as string[];
    let sub =
      parts.length === 2
        ? t("details.and", { a: parts[0], b: parts[1] })
        : parts[0] || "";
    if (tot) sub += `, ${size(tot)}`;
    sub += ".";
    if (newest) sub += ` ${t("details.updated", { t: when(newest) })}`;
    bar.innerHTML = head(t("details.folder"), pinBtn(base));
    main.innerHTML = `<h3>${esc(name)}/</h3><div class="sub num">${esc(sub)}</div><div class=dacts><button class=btn data-cp="${esc(location.origin + base)}">${COPY}${esc(t("list.copy"))}</button></div>${linkBlock(location.origin + base)}<p class=hint style="margin-top:22px">${esc(t("details.hint"))}</p>`;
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
  function file(r: Row) {
    const url = abs(r.h);
    const k = kind(r.n);
    const binJson =
      k === "bin" ? all.find((x) => x.n === `${r.n}.json`) : undefined;
    const isBin = k === "bin" || /\.bin\.json$/i.test(r.n);
    const cdn = cdnFor(route.patch, route.prefix + r.n);
    const pv =
      k === "image"
        ? `<img src="${esc(url)}" alt="" decoding=async>`
        : k === "audio"
          ? `<audio controls preload=none src="${esc(url)}"></audio>`
          : k === "video"
            ? `<video controls preload=metadata src="${esc(url)}"></video>`
            : k === "text" || binJson
              ? "<pre class=ld></pre>"
              : `<div class=box>${esc(t("details.nopv"))}</div>`;
    bar.innerHTML = head(
      t("details.file"),
      `${pinBtn(base + r.h)}<a class=iconbtn href="${esc(url)}" target=_blank rel=noopener aria-label="${esc(t("details.open"))}" title="${esc(t("details.open"))}">${use("ext")}</a>`,
    );
    const binName = r.n.replace(/\.json$/i, "");
    main.innerHTML = `<div class="pv${k === "image" && /icons/i.test(route.prefix) ? " icon" : ""}">${pv}</div><h3>${esc(r.n)}</h3><div class="sub num">${esc(
      `${typeOf(r.n, k)}, ${r.s}. ${t("details.modified", { t: when(r.d) })}`,
    )}</div><div class=dacts>${
      isBin
        ? `<a class="btn primary" href="?bin=${encodeURIComponent(binName)}">${use("braces")}${esc(t("details.bin"))}</a><a class=btn href="${esc(url)}" download>${DL}${esc(t("details.download"))}</a>`
        : `<a class="btn primary" href="${esc(url)}" download>${DL}${esc(t("details.download"))}</a><button class=btn data-cp="${esc(url)}">${COPY}${esc(t("list.copy"))}</button>`
    }</div>${
      cdn
        ? `<h4>${esc(t("details.cdn"))}</h4><div class=alsocdn>${use("globe")}<span class=u title="${esc(cdn)}">${esc(tail(cdn.replace("https://", ""), 46))}</span>${copyBtn(cdn, t("list.copy"))}</div>`
        : ""
    }${linkBlock(url)}<h4>${esc(t("details.details"))}</h4><dl class="kv num"><dt>${esc(t("fileExplorer.size"))}</dt><dd>${esc(r.s)}</dd><dt>${esc(t("fileExplorer.modified"))}</dt><dd>${esc(fullDate(r.d))}</dd></dl>`;
    const pre = main.querySelector<HTMLElement>("pre.ld");
    if (!pre) return;
    const my = ++token;
    const src = binJson || r;
    // the fetch, cache and highlighter are a chunk of their own: only text previews need them
    import("./preview")
      .then(({ load, json, text }) =>
        load(abs(src.h), src.d, !!binJson).then((v) => ({ v, json, text })),
      )
      .then(({ v, json, text }) => {
        if (my !== token) return;
        if (v.c != null) {
          pre.outerHTML = `<div class=box><b class=num>${v.c.toLocaleString(CD.lang)}</b>${esc(t("details.objects"))}</div>`;
          return;
        }
        const s = v.x || "";
        pre.innerHTML = /^\s*[[{]/.test(s) ? json(s) : text(s);
        pre.classList.remove("ld");
      })
      .catch(() => {
        if (my === token)
          pre.outerHTML = `<div class=box>${esc(t("details.nopv"))}</div>`;
      });
  }

  // ---- selection --------------------------------------------------------------------------------------------
  const st = d.createElement("style");
  d.head.append(st);
  const render = () => (sel ? file(sel) : folder());
  function select(r: Row | null, how: "click" | "kb" | "pop" = "click") {
    if (r === sel) return;
    const had = !!sel;
    sel = r;
    token++;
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
    render();
    if (r && how === "kb") reveal(r);
    if (r && innerWidth <= 860) panelEl.scrollTop = 0;
    d.dispatchEvent(
      new CustomEvent("cd:sel", {
        detail: r
          ? { name: r.n, href: r.h, url: abs(r.h), kb: how === "kb" }
          : null,
      }),
    );
  }
  // keep the keyboard selection on screen (the grid island scrolls its own cards on cd:sel)
  function reveal(r: Row) {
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
    const sheet = innerWidth <= 860 ? innerHeight * 0.64 : 0;
    if (y < 80 || y + rh > innerHeight - sheet)
      scrollBy({ top: y - (innerHeight - sheet) / 2 });
  }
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
        b.classList.toggle("on", on);
        d.dispatchEvent(new CustomEvent("cd:pins"));
        toast(t(on ? "pins.title" : "pins.off"));
      } else if (ds.tab) {
        tab = ds.tab;
        render();
      } else if ("x" in ds) {
        if (sel) select(null);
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
    if (!href || href.endsWith("/")) return;
    const r = all.find((x) => x.h === href);
    if (!r) return;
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
      else if (sel) select(null);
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

  const first = fromHash();
  if (first) {
    sel = null;
    // a shared #f= link: select without a new history entry
    select(first, "pop");
  } else render();
}
