// BIN viewer (?bin=<file>.bin on a folder URL): reads the .bin.json the exporter writes next to
// every .bin and shows it as a typed, collapsible tree. Only what is expanded is in the DOM: object
// rows are appended a page at a time as you scroll, an object's fields are built when it opens,
// and nested lists/maps past a small size stay folded until clicked. Search and bulk rendering run
// in idle-time slices. The parsed file is cached in IndexedDB and revalidated with its ETag.
import type { IslandCtx } from "../../core/islands";
import { idbGet, idbSet } from "../../core/store";
import en from "./i18n/en.json";
import "./bin.css";
import {
  copies,
  type Dict,
  dict,
  esc,
  ic,
  idle,
  jsonHL,
  patchRoot,
  type Tr,
  vx,
} from "./kit";

const lazy = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

type Obj = { [k: string]: unknown; __type?: string };
type Data = Record<string, unknown>;
type Cache = { e: string | null; m: string | null; at: number; d: Data };

const PAGE = 80; // object rows appended per page
const KIDS = 200; // children of one list/map rendered per "show more"
const AUTO = 300; // lines a body may auto-expand before nested containers stay folded

const isHash = (s: string) => /^\{[0-9a-f]{8}\}$/.test(s);
const short = (k: string) => (isHash(k) ? k : k.split("/").pop() || k);
const isAsset = (v: unknown): v is string =>
  typeof v === "string" && /^assets\/.+\.(dds|tex|png)$/i.test(v);

/** fetch + parse, cached in IndexedDB under the URL and revalidated with ETag / Last-Modified */
async function fetchJson(url: string): Promise<Data | number> {
  const key = `bin:${url}`;
  const c = await idbGet<Cache>(key);
  // no validator (the dev proxy drops them): trust the copy for ten minutes
  if (c && !c.e && !c.m && Date.now() - c.at < 6e5) return c.d;
  const h: Record<string, string> = {};
  if (c?.e) h["If-None-Match"] = c.e;
  else if (c?.m) h["If-Modified-Since"] = c.m;
  let r: Response;
  try {
    r = await fetch(url, { headers: h });
  } catch {
    return c ? c.d : 0;
  }
  if (r.status === 304 && c) return c.d;
  if (!r.ok) return r.status;
  try {
    const d = (await r.json()) as Data;
    const e = r.headers.get("etag");
    const m = r.headers.get("last-modified");
    idbSet(key, { e, m, at: Date.now(), d } satisfies Cache);
    return d;
  } catch {
    return -1;
  }
}

let mounted = false;
export default async function mount(ctx: IslandCtx) {
  if (mounted) return;
  mounted = true;
  const { CD } = ctx;
  const t: Tr = await dict(en, lazy);
  const d = document;
  const $ = (id: string) => d.getElementById(id);

  const name = new URLSearchParams(location.search).get("bin") || "";
  const jurl = new URL(
    name.endsWith(".json") ? name : `${name}.json`,
    location.href,
  );
  const burl = jurl.href.replace(/\.json$/, "");
  const file = decodeURIComponent(burl.split("/").pop() || "");
  const jfile = `${file}.json`;
  const root = patchRoot(CD);

  // ---- frame: actions in the core pathbar, toolbar + tree in #center, panes in #side/#details
  const pathbar = d.querySelector("#center>.pathbar");
  // the crumbs (file name last) stay on one line by themselves: core folds the middle to fit
  pathbar?.append(
    vx(
      "div",
      "acts",
      `<button class="tbtn" data-link>${ic("link", "sm")}${esc(t("copyLink"))}</button><a class="tbtn" href="${esc(jurl.href)}" target="_blank" rel="noopener">${ic("ext", "sm")}${esc(t("openJson"))}</a>`,
    ),
  );
  const bar = vx(
    "div",
    "toolbar",
    `<label class="filter lg">${ic("search", "sm")}<input id="binq" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(t("find"))}" aria-label="${esc(t("find"))}"><kbd>/</kbd></label><span class="count num" id="bcnt"></span><div class="right"><div class="seg2" role="group" aria-label="${esc(t("format"))}"><button type="button" class="on" data-tab="tree">${esc(t("tree"))}</button><button type="button" data-tab="json">${esc(t("json"))}</button></div><button type="button" class="tbtn" data-all>${ic("expand", "sm")}<span></span></button></div>`,
  );
  const tree = vx("div", "btree");
  tree.id = "btree";
  $("center")?.append(bar, tree);
  const side = vx("div");
  $("side")?.append(side);
  const det = $("details") as HTMLElement;
  copies(ctx, det);
  pathbar?.addEventListener("click", (e) => {
    if ((e.target as Element).closest("[data-link]")) {
      navigator.clipboard
        ?.writeText(location.href)
        .then(() => ctx.toast(CD.t("list.copied", "Copied")));
    }
  });

  tree.innerHTML = `<div class="empty">${esc(t("loading", { f: jfile }))}</div>`;
  const res = jurl.origin === location.origin ? await fetchJson(jurl.href) : 0;
  if (typeof res === "number") {
    bar.hidden = true;
    // no .bin.json: when the .bin itself is not in the folder either (a mistyped ?bin=, a file gone
    // in this patch), say so and lead back to the folder rather than offer a download that 404s
    const gone =
      res === 404 &&
      (await fetch(burl, { method: "HEAD" }).then(
        (r) => r.status === 404,
        () => false,
      ));
    tree.innerHTML = gone
      ? `<div class="empty">${esc(t("absent", { f: file }))}<br><a class="btn" style="margin-top:14px" href="${esc(location.pathname)}">${ic("folder", "sm")}${esc(t("openFolder"))}</a></div>`
      : `<div class="empty">${esc(t(res === 404 ? "missing" : "failed", { f: res === 404 ? file : jfile }))}<br><a class="btn" style="margin-top:14px" href="${esc(burl)}" download>${ic("download", "sm")}${esc(t("download", { f: file }))}</a></div>`;
    return;
  }
  const D = res;

  // ---- data
  const ALL = Object.entries(D)
    .filter(([k, v]) => k !== "__linked" && v && typeof v === "object")
    .sort(
      ([a], [b]) => +isHash(a) - +isHash(b) || (a < b ? -1 : a > b ? 1 : 0),
    ) as [string, Obj][];
  const BY = new Map(ALL);
  const types = new Map<string, string[]>();
  for (const [k, o] of ALL) {
    const ty = String(o.__type ?? "");
    const g = types.get(ty);
    g ? g.push(k) : types.set(ty, [k]);
  }
  const linked = Array.isArray(D.__linked) ? D.__linked.length : 0;
  const low = new Map<string, string>(); // lowercased JSON per object, built on first search

  const S = {
    q: "",
    type: "",
    tab: "tree",
    sel: "",
    open: new Set<string>(),
  };
  const hk = decodeURIComponent(location.hash.slice(1));
  S.sel = BY.has(hk) ? hk : ALL[0]?.[0] || "";
  if (S.sel) S.open.add(S.sel);

  // ---- tree lines
  const hl = (s: string) => {
    const e = esc(s);
    const q = esc(S.q.trim());
    if (!q) return e;
    const i = e.toLowerCase().indexOf(q.toLowerCase());
    return i < 0
      ? e
      : `${e.slice(0, i)}<mark>${e.slice(i, i + q.length)}</mark>${e.slice(i + q.length)}`;
  };
  // a break chance after each "/" and "_" of a string's text (never inside the <mark> tags hl adds), so a
  // narrow row folds a path between folders rather than inside a name
  const fold = (h: string) => h.replace(/[/_](?![^<]*>)/g, "$&<wbr>");
  const rawOf = (s: string) =>
    `${root}game/${s.toLowerCase().replace(/\.(dds|tex)$/, ".png")}`;
  const val = (v: unknown): string => {
    if (isAsset(v)) {
      const r = rawOf(v);
      return `<a class="bv asset" href="${esc(r)}" target="_blank" rel="noopener" title="${esc(t("opens", { p: r }))}">"${fold(hl(v))}"</a>`;
    }
    if (typeof v === "string")
      return `<span class="bv s">"${fold(hl(v))}"</span>`;
    if (typeof v === "number")
      return `<span class="bv n">${Number.isInteger(v) ? v : +v.toFixed(4)}</span>`;
    if (typeof v === "boolean") return `<span class="bv b">${v}</span>`;
    return `<span class="bv">${esc(String(v))}</span>`;
  };
  const key = (k: string) =>
    isHash(k)
      ? `<span class="bk h" title="${esc(t("hash"))}">${hl(k)}</span>`
      : `<span class="bk">${hl(k)}</span>`;
  const line = (dp: number, h: string) =>
    `<div class="bl" style="--d:${dp}">${h}</div>`;

  // containers are registered so a click can render their children later
  let reg: [unknown, number][] = [];
  type Ctx = { n: number; q: string };
  const has = (v: unknown, q: string) =>
    JSON.stringify(v).toLowerCase().includes(q);
  const size = (v: object) =>
    Array.isArray(v)
      ? v.length
      : Object.keys(v).length - ("__type" in v ? 1 : 0);

  const kids = (id: number, from: number, c: Ctx): string => {
    const [v, dp] = reg[id];
    const arr = Array.isArray(v);
    const ents: [string | number, unknown][] = arr
      ? (v as unknown[]).map((x, i) => [i, x])
      : Object.entries(v as Obj).filter(([k]) => k !== "__type");
    const end = Math.min(ents.length, from + KIDS);
    let h = "";
    for (let i = from; i < end; i++) {
      const [k, x] = ents[i];
      h += item(
        arr ? `<span class="idx">${k}</span>` : key(k as string),
        x,
        dp + 1,
        c,
      );
    }
    if (end < ents.length)
      h += line(
        dp + 1,
        `<button type="button" class="more" data-m="${id}" data-s="${end}">${esc(t("more", { n: ents.length - end }))}</button>`,
      );
    return h;
  };
  const cont = (head: string, v: object, dp: number, c: Ctx) => {
    const n = size(v);
    if (!n) return line(dp, head);
    const id = reg.push([v, dp]) - 1;
    const open = c.n < AUTO && (c.q ? has(v, c.q) : n <= 40);
    c.n++;
    return `<div class="bl c${open ? " o" : ""}" style="--d:${dp}" data-n="${id}">${ic("right", "sm cv")}${head}</div>${open ? `<div class="bg">${kids(id, 0, c)}</div>` : ""}`;
  };
  const item = (head: string, x: unknown, dp: number, c: Ctx): string => {
    c.n++;
    if (Array.isArray(x)) {
      if (x.length && x.length <= 8 && x.every((n) => typeof n === "number"))
        return line(
          dp,
          `${head}<span class="bv">[${x.map(val).join(", ")}]</span>`,
        );
      return cont(
        `${head}<span class="bt">${esc(t("list", { n: x.length }))}</span>`,
        x,
        dp,
        c,
      );
    }
    if (x && typeof x === "object") {
      const o = x as Obj;
      const ks = Object.keys(o);
      if (o.__type && ks.length === 2 && "baseValue" in o)
        return line(
          dp,
          `${head}${val(o.baseValue)}<span class="bt">${hl(o.__type)}</span>`,
        );
      return cont(
        `${head}<span class="bt">${o.__type ? hl(o.__type) : esc(t("map"))}</span>`,
        o,
        dp,
        c,
      );
    }
    return line(dp, head + val(x));
  };
  const body = (k: string) => {
    const id = reg.push([BY.get(k), -1]) - 1;
    return kids(id, 0, { n: 0, q: S.q.trim().toLowerCase() });
  };

  // ---- object rows: paged in as the sentinel scrolls into view, bodies filled in idle time
  let rows: [string, Obj][] = ALL;
  let shown = 0;
  let auto = new Set<string>();
  let gen = 0;
  const fillQ: HTMLElement[] = [];
  const sentinel = d.createElement("div");
  sentinel.className = "bsent";
  const io = new IntersectionObserver((es) => es[0]?.isIntersecting && page(), {
    rootMargin: "600px",
  });

  const rowHtml = ([k, o]: [string, Obj]) => {
    const open = S.open.has(k) || auto.has(k);
    const ty = String(o.__type ?? "");
    return `<div class="bo${open ? " open" : ""}${S.sel === k ? " sel" : ""}" data-k="${esc(k)}">${ic("right", "sm chev")}<span class="on${isHash(k) ? " hash" : ""}">${hl(short(k))}</span><span class="ty">${hl(ty)}</span>${!isHash(k) && k.includes("/") ? `<span class="op" title="${esc(k)}"><bdi>${esc(k)}</bdi></span>` : ""}</div>${open ? `<div class="bbody" data-b="${esc(k)}"></div>` : ""}`;
  };
  const fill = (until: number) => {
    while (fillQ.length && performance.now() < until) {
      const el = fillQ.shift() as HTMLElement;
      if (el.isConnected) el.innerHTML = body(el.dataset.b || "");
    }
    if (fillQ.length) idle(fill);
  };
  function page() {
    if (S.tab !== "tree" || shown >= rows.length) return;
    const end = Math.min(rows.length, shown + PAGE);
    sentinel.insertAdjacentHTML(
      "beforebegin",
      rows.slice(shown, end).map(rowHtml).join(""),
    );
    shown = end;
    const was = fillQ.length;
    for (const el of tree.querySelectorAll<HTMLElement>(".bbody:empty"))
      fillQ.push(el);
    if (!was) fill(performance.now() + 10);
  }
  const showTo = (i: number) => {
    while (shown <= i && shown < rows.length) page();
  };

  const count = () => {
    const c = $("bcnt");
    if (c)
      c.textContent =
        S.q.trim() || S.type
          ? t("of", { n: rows.length, total: ALL.length }, ALL.length)
          : t("obj", { n: ALL.length });
    const a = bar.querySelector("[data-all] span");
    if (a) a.textContent = t(S.open.size > 1 ? "collapse" : "expand");
  };

  function render() {
    count();
    fillQ.length = 0;
    reg = [];
    shown = 0;
    io.disconnect();
    if (S.tab === "json") {
      const o = BY.get(S.sel);
      let s = o ? JSON.stringify(o, null, 2) : "";
      const cut = s.length > 2e5;
      if (cut) s = `${s.slice(0, 2e5)}\n…`;
      tree.innerHTML = `<pre class="bjson">${jsonHL(s)}</pre>${cut ? `<p class="hint">${esc(t("cut", { n: 200 }))}</p>` : ""}`;
      return;
    }
    if (!rows.length) {
      tree.innerHTML = `<div class="empty">${esc(t("none", { q: S.q.trim() }))}</div>`;
      return;
    }
    tree.textContent = "";
    tree.append(sentinel);
    page();
    io.observe(sentinel);
  }

  // search / type filter: matching runs in idle slices, then the rows re-render once
  function search() {
    const my = ++gen;
    const q = S.q.trim().toLowerCase();
    const out: [string, Obj][] = [];
    let i = 0;
    const step = (until: number) => {
      if (my !== gen) return;
      while (i < ALL.length && performance.now() < until) {
        const e = ALL[i++];
        if (S.type && String(e[1].__type ?? "") !== S.type) continue;
        if (q && !e[0].toLowerCase().includes(q)) {
          let s = low.get(e[0]);
          if (s === undefined) {
            s = JSON.stringify(e[1]).toLowerCase();
            low.set(e[0], s);
          }
          if (!s.includes(q)) continue;
        }
        out.push(e);
      }
      if (i < ALL.length) return idle(step);
      rows = out;
      auto = new Set(q.length >= 2 ? out.slice(0, 6).map((e) => e[0]) : []);
      render();
    };
    step(performance.now() + 8);
  }

  // ---- side: file, then objects grouped by type
  const folder = CD.seg.slice(-2).join("/");
  const fsize =
    d
      .querySelector(`#list a[href="${CSS.escape(encodeURIComponent(file))}"]`)
      ?.closest("tr")
      ?.querySelector(".size")?.textContent || "";
  const sideHtml = () => {
    const grp = [...types].sort((a, b) => b[1].length - a[1].length);
    return `<div class="sh">${esc(t("file"))}</div><a class="si" href="${esc(burl)}" download>${ic("bin")}<span class="t">${esc(file)}</span><span class="v">${esc(fsize)}</span></a><a class="si" href="./">${ic("folder", "fo")}<span class="t">${esc(folder)}</span></a><div class="sh">${esc(t("byType"))}<span class="num">${ALL.length}</span></div><button type="button" class="si${S.type ? "" : " on"}" data-t="">${esc(t("all"))}<span class="v num">${ALL.length}</span></button>${grp
      .map(
        ([ty, ks]) =>
          `<div class="tgroup"><button type="button" class="si${S.type === ty ? " on" : ""}" data-t="${esc(ty)}"><span class="t${isHash(ty) ? " h" : ""}">${esc(ty)}</span><span class="v num">${ks.length}</span></button>${
            S.type === ty
              ? `<div class="kids">${ks
                  .slice(0, 12)
                  .map(
                    (k) =>
                      `<button type="button" class="si" data-k="${esc(k)}"><span class="t">${esc(short(k))}</span></button>`,
                  )
                  .join("")}</div>`
              : ""
          }</div>`,
      )
      .join("")}`;
  };

  // ---- details: the selected object
  const details = () => {
    const k = S.sel;
    const o = BY.get(k);
    if (!o) {
      det.hidden = true;
      return;
    }
    det.hidden = false;
    const as = new Set<string>();
    const walk = (v: unknown) => {
      if (as.size >= 8) return;
      if (isAsset(v)) as.add(v);
      else if (v && typeof v === "object")
        for (const x of Object.values(v)) walk(x);
    };
    walk(o);
    const n = Object.keys(o).filter((x) => !x.startsWith("__")).length;
    // an object without a type reads as one ("Object with 3 fields."), not " with 3 fields."
    const ty = String(o.__type ?? "");
    const sub = ty ? t("fields", { type: ty, n }) : t("fieldsNoType", { n });
    const hashed = ALL.filter(([x]) => isHash(x)).length;
    const cp = `<button type="button" class="iconbtn" data-copy="${esc(k)}" aria-label="${esc(t("copyPath"))}">${ic("copy", "sm")}</button>`;
    det.innerHTML = `<div class="dbar"><span class="t">${esc(t("object"))}</span>${cp}</div><div class="dbody"><h3 style="margin-top:6px">${esc(short(k))}</h3><div class="sub">${esc(sub)}</div><h4>${esc(t("path"))}</h4><div class="urlbox"><span class="u" title="${esc(k)}"><bdi>${esc(k)}</bdi></span>${cp}</div>${
      as.size
        ? `<h4>${esc(t("assets"))}</h4><div class="assets">${[...as]
            .map((a) => {
              const r = rawOf(a);
              return `<a href="${esc(r)}" target="_blank" rel="noopener" title="${esc(r)}"><img src="${esc(r)}" alt="" loading="lazy"></a>`;
            })
            .join("")}</div><p class="hint">${esc(t("hint"))}</p>`
        : ""
    }<h4>${esc(t("thisFile"))}</h4><dl class="kv num"><dt>${esc(t("objects"))}</dt><dd>${esc(t("inTypes", { n: ALL.length, t: types.size }, types.size))}</dd><dt>${esc(t("unnamed"))}</dt><dd>${esc(t("hashed", { n: hashed }))}</dd><dt>${esc(t("links"))}</dt><dd>${esc(linked ? t("linksN", { n: linked }) : t("noLinks"))}</dd></dl><div class="dacts" style="margin-top:18px"><a class="btn" href="${esc(burl)}" download>${ic("download", "sm")}${esc(file)}</a><a class="btn" href="${esc(jurl.href)}" download>${ic("download", "sm")}${esc(jfile)}</a></div></div>`;
  };

  /** select an object; clicking the selected one again folds it, `keep` forces it open */
  const select = (k: string, scroll: boolean, keep = false) => {
    const row0 = tree.querySelector(`.bo[data-k="${CSS.escape(k)}"]`);
    const open = S.sel !== k || keep || !row0?.classList.contains("open");
    S.sel = k;
    open ? S.open.add(k) : S.open.delete(k);
    if (!open) auto.delete(k);
    history.replaceState(history.state, "", `#${encodeURIComponent(k)}`);
    details();
    if (S.tab === "json") return render();
    // patch the one row in place instead of re-rendering the list
    const i = rows.findIndex((r) => r[0] === k);
    if (i < 0) return;
    showTo(i);
    for (const el of tree.querySelectorAll(".bo.sel"))
      el.classList.remove("sel");
    const row = tree.querySelector<HTMLElement>(
      `.bo[data-k="${CSS.escape(k)}"]`,
    );
    if (!row) return;
    row.classList.add("sel");
    const nx = row.nextElementSibling;
    const had = nx?.classList.contains("bbody");
    if (!open && had) nx?.remove();
    if (open && !had)
      row.insertAdjacentHTML(
        "afterend",
        `<div class="bbody" data-b="${esc(k)}">${body(k)}</div>`,
      );
    row.classList.toggle("open", open);
    count();
    if (scroll) row.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  // ---- events
  tree.addEventListener("click", (e) => {
    const el = e.target as Element;
    if (el.closest("a")) return;
    const m = el.closest<HTMLElement>("button.more");
    if (m) {
      const html = kids(+(m.dataset.m || 0), +(m.dataset.s || 0), {
        n: 0,
        q: S.q.trim().toLowerCase(),
      });
      m.parentElement?.insertAdjacentHTML("afterend", html);
      m.parentElement?.remove();
      return;
    }
    const c = el.closest<HTMLElement>(".bl.c");
    if (c) {
      const open = c.classList.toggle("o");
      if (open) {
        c.insertAdjacentHTML(
          "afterend",
          `<div class="bg">${kids(+(c.dataset.n || 0), 0, { n: AUTO, q: "" })}</div>`,
        );
      } else if (c.nextElementSibling?.classList.contains("bg"))
        c.nextElementSibling.remove();
      return;
    }
    const r = el.closest<HTMLElement>(".bo");
    if (r) select(r.dataset.k || "", false);
  });
  side.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>(
      "button[data-t],button[data-k]",
    );
    if (!b) return;
    if (b.dataset.k) {
      return select(b.dataset.k, true, true);
    }
    S.type = b.dataset.t === S.type ? "" : b.dataset.t || "";
    side.innerHTML = sideHtml();
    search();
  });
  let tm = 0;
  const inp = $("binq") as HTMLInputElement;
  inp.addEventListener("input", () => {
    clearTimeout(tm);
    tm = window.setTimeout(() => {
      S.q = inp.value;
      search();
    }, 120);
  });
  bar.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("button");
    if (!b) return;
    if (b.dataset.tab) {
      S.tab = b.dataset.tab;
      for (const x of bar.querySelectorAll("[data-tab]"))
        x.classList.toggle("on", x === b);
      render();
    } else if (b.hasAttribute("data-all")) {
      S.open = S.open.size > 1 ? new Set() : new Set(rows.map((r) => r[0]));
      auto = new Set();
      render();
    }
  });
  // "/" jumps to this filter instead of opening site search (Ctrl+K still opens it)
  addEventListener(
    "keydown",
    (e) => {
      if (
        e.key !== "/" ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target as Element).closest?.(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      inp.focus();
    },
    true,
  );

  side.innerHTML = sideHtml();
  d.getElementById("layout")?.classList.remove("no-details");
  details();
  render();
  if (hk && BY.has(hk)) {
    const i = rows.findIndex((r) => r[0] === hk);
    showTo(i);
    tree
      .querySelector(`.bo[data-k="${CSS.escape(hk)}"]`)
      ?.scrollIntoView({ block: "start" });
  }
}
