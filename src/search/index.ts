// Search palette (lazy chunk). The core app calls mountSearch() on the first focus,
// pointerdown, "/" or Ctrl+K; everything heavy happens in ./worker.ts.
import { type ComponentChildren, h, render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Hit, Result } from "./engine.ts";
import type { In, Out, State } from "./worker.ts";

export interface SearchOpts {
  /** patch folder, e.g. "lol/latest", "lol/pbe", "val/latest" */
  patch: string;
  /** current folder inside the patch, e.g. "game/assets/characters/" ("" = patch root) */
  prefix: string;
  /** translate a key; may return the key itself or "" when missing (English is used then) */
  t: (k: string) => string;
  /** text to open with (the 404 page searches for the missing name) */
  q?: string;
}

const EN: Record<string, string> = {
  "palette.label": "Search files",
  "palette.placeholder": "Search files and folders",
  "palette.folder": "This folder",
  "palette.patch": "Whole patch",
  "palette.noFolder":
    "This folder is not in the file list, showing the whole patch",
  "palette.loading": "Loading index…",
  "palette.indexing": "Indexing {pct}%",
  "palette.indexingN": "Indexing {n} files",
  "palette.partial": "Showing files indexed so far",
  "palette.results": "{n} results",
  "palette.resultsMore": "{n}+ results",
  "palette.result": "1 result",
  "palette.empty": 'No files match "{q}".',
  "palette.emptyHint":
    "Try part of a name, a path like champions/ahri, or a glob like *.ogg",
  "palette.recent": "Recent searches",
  "palette.opened": "Recently opened",
  "palette.clear": "Clear",
  "palette.more": "Show more",
  "palette.copy": "Copy link",
  "palette.copied": "Link copied",
  "palette.cancel": "Cancel",
  "palette.retry": "Retry",
  "palette.errOffline":
    "You are offline. Search needs to download the file list once.",
  "palette.errMissing": "This patch has no file list to search.",
  "palette.errFailed": "Could not load the file list.",
  "palette.kMove": "move",
  "palette.kOpen": "open",
  "palette.kCopy": "copy link",
  "palette.kScope": "scope",
  "palette.kClose": "close",
};
export const KEYS = Object.keys(EN);

/** query and scope survive closing the palette (until reload) */
let keepQ = "";
let keepScope: "dir" | "all" | null = null;
const RECENT = "cd.search.recent";
const MAXR = 6;
interface Recent {
  q: string[];
  f: string[];
}
const loadRecent = (): Recent => {
  try {
    const r = JSON.parse(localStorage.getItem(RECENT) || "{}");
    return {
      q: Array.isArray(r.q) ? r.q : [],
      f: Array.isArray(r.f) ? r.f : [],
    };
  } catch {
    return { q: [], f: [] };
  }
};
const saveRecent = (r: Recent) => {
  try {
    localStorage.setItem(RECENT, JSON.stringify(r));
  } catch {}
};
const remember = (q: string, url: string) => {
  const r = loadRecent();
  const qs = q.trim();
  if (qs) r.q = [qs, ...r.q.filter((x) => x !== qs)].slice(0, MAXR);
  r.f = [url, ...r.f.filter((x) => x !== url)].slice(0, MAXR);
  saveRecent(r);
};

const urlOf = (patch: string, p: string) =>
  `/${patch}/${p.split("/").map(encodeURIComponent).join("/")}`;
const normPrefix = (patch: string, p: string) => {
  let s = p.replace(/^\/+/, "");
  if (s === patch || s.startsWith(`${patch}/`)) s = s.slice(patch.length + 1);
  return s && !s.endsWith("/") ? `${s}/` : s;
};

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.append(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

// ------------------------------------------------------------------ worker link
let worker: Worker | null = null;
let lastSt: State | null = null;
const subs = new Set<(m: Out) => void>();
const send = (m: In) => worker?.postMessage(m);
function connect(patch: string) {
  if (!worker) {
    worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (e: MessageEvent<Out>) => {
      if (e.data.t === "st") lastSt = e.data.st;
      for (const f of subs) f(e.data);
    };
  }
  send({ t: "open", patch, base: location.origin });
}

// ------------------------------------------------------------------ view
const svg = (d: string, cls = "") =>
  h(
    "svg",
    { class: cls, viewBox: "0 0 24 24", "aria-hidden": "true" },
    h("path", { d }),
  );
const I_SEARCH = "M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16m10 18-4.3-4.3";
const I_FILE =
  "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zm0 0v5h5";
const I_DIR =
  "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z";
const I_COPY =
  "M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1";
const I_CLOCK = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m0 4v5l3 2";

/** text[a, b) with the [s, e, s, e, ...] ranges (path coordinates) wrapped in <mark> */
function marked(text: string, a: number, b: number, r: number[]) {
  const out: (string | ReturnType<typeof h>)[] = [];
  const rs: [number, number][] = [];
  for (let i = 0; i < r.length; i += 2) {
    const s = Math.max(r[i], a);
    const e = Math.min(r[i + 1], b);
    if (s < e) rs.push([s, e]);
  }
  rs.sort((x, y) => x[0] - y[0]);
  let at = a;
  for (const [s, e] of rs) {
    if (e <= at) continue;
    const s2 = Math.max(s, at);
    if (s2 > at) out.push(text.slice(at, s2));
    out.push(h("mark", null, text.slice(s2, e)));
    at = e;
  }
  if (at < b) out.push(text.slice(at, b));
  return out;
}

interface Row {
  key: string;
  url: string;
  icon: string;
  name: unknown;
  sub: unknown;
  q?: string;
}

function Palette({ o, onClose }: { o: SearchOpts; onClose: () => void }) {
  const tr = (k: string, v?: Record<string, string | number>) => {
    let s = o.t(k);
    if (!s || s === k) s = EN[k] ?? k;
    return v ? s.replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? "")) : s;
  };
  const prefix = normPrefix(o.patch, o.prefix);
  const [q, setQ] = useState(keepQ);
  const [scope, setScope] = useState<"dir" | "all">(
    prefix ? (keepScope ?? "dir") : "all",
  );
  const [limit, setLimit] = useState(50);
  const [st, setSt] = useState<State | null>(
    lastSt?.patch === o.patch ? lastSt : null,
  );
  const [res, setRes] = useState<{
    r: Result;
    ms: number;
    scope: boolean;
    q: string;
  } | null>(null);
  const [sel, setSel] = useState(0);
  const [copied, setCopied] = useState("");
  const [recent, setRecent] = useState(loadRecent);
  const inp = useRef<HTMLInputElement>(null);
  const qid = useRef(0);
  const sentQ = useRef("");

  useEffect(() => {
    const f = (m: Out) => {
      if (m.t === "st") {
        if (m.st.patch === o.patch) setSt(m.st);
      } else if (m.id === qid.current)
        setRes({ r: m.res, ms: m.ms, scope: m.scope, q: sentQ.current });
    };
    subs.add(f);
    connect(o.patch);
    inp.current?.focus();
    inp.current?.select();
    return () => void subs.delete(f);
  }, [o.patch]);

  useEffect(() => {
    if (!prefix) setScope("all");
  }, [prefix]);

  useEffect(() => {
    const id = ++qid.current;
    sentQ.current = q;
    keepQ = q;
    if (prefix) keepScope = scope;
    send({ t: "q", id, q, scope: scope === "dir" ? prefix : "", limit });
    if (!q.trim()) setRes(null);
  }, [q, scope, limit, prefix, o.patch]);

  useEffect(() => setSel(0), [q, scope]);

  // ---- rows: results, or recents when the box is empty
  const rows: Row[] = [];
  const empty = !q.trim();
  let nRecentQ = 0;
  if (empty) {
    for (const x of recent.q)
      rows.push({
        key: `q${x}`,
        url: "",
        icon: I_CLOCK,
        name: x,
        sub: null,
        q: x,
      });
    nRecentQ = rows.length;
    for (const u of recent.f) {
      let p = u;
      try {
        p = decodeURIComponent(u);
      } catch {}
      const ix = p.lastIndexOf("/", p.length - 2) + 1;
      rows.push({
        key: `f${u}`,
        url: u,
        icon: p.endsWith("/") ? I_DIR : I_FILE,
        name: p.slice(ix),
        sub: p.slice(1, ix),
      });
    }
  } else if (res) {
    for (const x of res.r.items as Hit[]) {
      const end = x.d ? x.p.length - 1 : x.p.length;
      rows.push({
        key: x.p,
        url: urlOf(o.patch, x.p),
        icon: x.d ? I_DIR : I_FILE,
        name: marked(x.p, x.n, end, x.h),
        sub: x.n ? marked(x.p, 0, x.n - 1, x.h) : `${o.patch}/`,
      });
    }
  }
  const cur = Math.min(sel, rows.length - 1);

  useEffect(() => {
    document
      .getElementById(`cds-o${cur}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [cur]);

  const go = (r: Row, tab: boolean) => {
    if (r.q !== undefined) {
      setQ(r.q);
      inp.current?.focus();
      return;
    }
    remember(q, r.url);
    if (tab) window.open(r.url, "_blank", "noopener");
    else {
      onClose();
      location.assign(r.url);
    }
  };
  const doCopy = (r: Row) => {
    if (!r.url) return;
    copy(location.origin + r.url);
    setCopied(r.key);
    setTimeout(() => setCopied((c) => (c === r.key ? "" : c)), 1500);
  };

  const onKey = (e: KeyboardEvent) => {
    const n = rows.length;
    const k = e.key;
    if (
      k === "ArrowDown" ||
      k === "ArrowUp" ||
      k === "PageDown" ||
      k === "PageUp"
    ) {
      e.preventDefault();
      if (!n) return;
      const d =
        k === "ArrowDown"
          ? 1
          : k === "ArrowUp"
            ? -1
            : k === "PageDown"
              ? 8
              : -8;
      setSel(
        Math.abs(d) === 1
          ? (cur + d + n) % n
          : Math.max(0, Math.min(n - 1, cur + d)),
      );
    } else if (k === "Enter") {
      e.preventDefault();
      const r = rows[cur];
      if (!r) return;
      if (e.shiftKey) doCopy(r);
      else go(r, e.ctrlKey || e.metaKey);
    } else if (k === "Tab") {
      if (!prefix) return;
      e.preventDefault();
      setScope((s) => (s === "dir" ? "all" : "dir"));
    } else if (k === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  // ---- status
  let status = "";
  let err = "";
  if (st?.phase === "error")
    err = tr(
      st.err === "offline"
        ? "palette.errOffline"
        : st.err === "missing"
          ? "palette.errMissing"
          : "palette.errFailed",
    );
  else if (!st || st.phase === "idb") status = tr("palette.loading");
  else if (st.phase === "net")
    status =
      st.pct >= 0
        ? tr("palette.indexing", { pct: Math.floor(st.pct * 100) })
        : tr("palette.indexingN", { n: st.files.toLocaleString() });
  const total = res && !empty ? res.r.total : -1;

  const list: ComponentChildren[] = rows.map((r, i) =>
    h(
      "a",
      {
        id: `cds-o${i}`,
        key: r.key,
        role: "option",
        "aria-selected": i === cur,
        class: i === cur ? "cds-r on" : "cds-r",
        href: r.url || undefined,
        onMouseMove: () => i !== cur && setSel(i),
        onClick: (e: MouseEvent) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) {
            if (r.url) remember(q, r.url);
            return; // let the browser open a new tab/window
          }
          e.preventDefault();
          go(r, false);
        },
      },
      svg(r.icon),
      h(
        "span",
        { class: "cds-tx" },
        h("span", { class: "cds-a" }, r.name as string),
        r.sub ? h("span", { class: "cds-b" }, r.sub as string) : null,
      ),
      r.url
        ? h(
            "button",
            {
              class: "cds-cp",
              type: "button",
              tabIndex: -1,
              title: tr("palette.copy"),
              "aria-label": tr("palette.copy"),
              onClick: (e: MouseEvent) => {
                e.preventDefault();
                e.stopPropagation();
                doCopy(r);
              },
            },
            copied === r.key
              ? h("span", { class: "cds-ok" }, tr("palette.copied"))
              : svg(I_COPY),
          )
        : null,
    ),
  );
  if (empty && rows.length) {
    if (nRecentQ)
      list.splice(
        0,
        0,
        h("div", { class: "cds-h", key: "hq" }, tr("palette.recent")),
      );
    if (rows.length > nRecentQ)
      list.splice(
        nRecentQ ? nRecentQ + 1 : 0,
        0,
        h("div", { class: "cds-h", key: "hf" }, tr("palette.opened")),
      );
    list.push(
      h(
        "button",
        {
          class: "cds-more",
          type: "button",
          key: "clr",
          onClick: () => {
            saveRecent({ q: [], f: [] });
            setRecent({ q: [], f: [] });
          },
        },
        tr("palette.clear"),
      ),
    );
  }

  let body: unknown = list;
  if (err)
    body = h(
      "div",
      { class: "cds-e" },
      err,
      " ",
      h(
        "button",
        {
          class: "cds-more",
          type: "button",
          onClick: () => send({ t: "retry" }),
        },
        tr("palette.retry"),
      ),
    );
  else if (
    !empty &&
    res &&
    !rows.length &&
    !res.r.partial &&
    st?.phase === "ready"
  )
    body = h(
      "div",
      { class: "cds-e" },
      h("div", null, tr("palette.empty", { q })),
      h("div", { class: "cds-f" }, tr("palette.emptyHint")),
    );
  else if (
    !empty &&
    res &&
    total > res.r.items.length &&
    (!res.r.partial || res.r.settled) &&
    limit < 1000
  )
    list.push(
      h(
        "button",
        {
          class: "cds-more",
          type: "button",
          key: "more",
          onClick: () => setLimit((l) => l + 100),
        },
        tr("palette.more"),
      ),
    );

  const note =
    !empty && res && scope === "dir" && !res.scope && st?.phase === "ready"
      ? tr("palette.noFolder")
      : "";
  const kb = (k: string, l: string) =>
    h("span", { class: "k" }, h("kbd", null, k), tr(l));

  return h(
    "div",
    null,
    h("div", { class: "cds-scrim", onClick: onClose }),
    h(
      "div",
      {
        class: "cds",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": tr("palette.label"),
      },
      h(
        "div",
        { class: "cds-in" },
        svg(I_SEARCH),
        h("input", {
          ref: inp,
          value: q,
          placeholder: tr("palette.placeholder"),
          "aria-label": tr("palette.label"),
          role: "combobox",
          "aria-expanded": "true",
          "aria-controls": "cds-list",
          "aria-activedescendant": rows.length ? `cds-o${cur}` : undefined,
          autocomplete: "off",
          autocapitalize: "off",
          spellcheck: false,
          enterKeyHint: "search",
          onInput: (e: Event) => {
            setQ((e.target as HTMLInputElement).value);
            setLimit(50);
          },
          onKeyDown: onKey,
        }),
        status
          ? h("span", { class: "cds-st", "aria-live": "polite" }, status)
          : null,
        h(
          "button",
          {
            class: "cds-x",
            type: "button",
            onClick: onClose,
          },
          tr("palette.cancel"),
        ),
      ),
      prefix
        ? h(
            "div",
            { class: "cds-sc" },
            h(
              "button",
              {
                type: "button",
                "aria-pressed": scope === "dir",
                title: `/${o.patch}/${prefix}`,
                onClick: () => {
                  setScope("dir");
                  inp.current?.focus();
                },
              },
              tr("palette.folder"),
            ),
            h(
              "button",
              {
                type: "button",
                "aria-pressed": scope === "all",
                onClick: () => {
                  setScope("all");
                  inp.current?.focus();
                },
              },
              tr("palette.patch"),
            ),
          )
        : null,
      h(
        "div",
        {
          class: "cds-res",
          id: "cds-list",
          role: "listbox",
          onMouseDown: (e: MouseEvent) =>
            (e.target as Element).closest("a") && e.preventDefault(),
        },
        note ? h("div", { class: "cds-h" }, note) : null,
        body as string,
      ),
      h(
        "div",
        { class: "cds-ft" },
        kb("↑↓", "palette.kMove"),
        kb("↵", "palette.kOpen"),
        kb("⇧↵", "palette.kCopy"),
        prefix ? kb("tab", "palette.kScope") : null,
        kb("esc", "palette.kClose"),
        h(
          "span",
          { class: "n", "aria-live": "polite" },
          total >= 0
            ? `${res?.r.settled ? tr("palette.resultsMore", { n: total.toLocaleString() }) : total === 1 ? tr("palette.result") : tr("palette.results", { n: total.toLocaleString() })} · ${Math.round(res?.ms ?? 0)} ms`
            : "",
          (res?.r.partial && !res.r.settled) || (res && !res.r.done && !empty)
            ? ` · ${tr("palette.partial")}`
            : "",
        ),
      ),
    ),
  );
}

// ------------------------------------------------------------------ styles
const CSS = `.cds-scrim{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.18)}.dark .cds-scrim{background:rgba(0,0,0,.45)}
.cds{position:fixed;z-index:80;top:13vh;left:50%;transform:translateX(-50%);width:min(660px,calc(100vw - 32px));max-height:80vh;display:flex;flex-direction:column;border-radius:24px;overflow:hidden;background:var(--elev,#fff);color:var(--fg,#18181b);box-shadow:var(--shadow,0 1px 2px rgba(0,0,0,.05),0 10px 30px -10px rgba(0,0,0,.16),0 30px 70px -24px rgba(0,0,0,.18)),var(--edge,0 0 0 1px rgba(0,0,0,.075));font:14px/1.4 Inter,system-ui,sans-serif;text-align:left}
.cds svg{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
.cds button{font:inherit;border:0;background:none;color:inherit;cursor:pointer}
.cds-in{display:flex;align-items:center;gap:12px;padding:0 20px;height:62px;flex:none;color:var(--muted,#5c5c66)}
.cds-in input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:17px;color:var(--fg,#18181b)}
.cds-st{font-size:12px;color:var(--faint,#92929b);white-space:nowrap}.cds-x{display:none;padding:8px 2px 8px 10px;color:var(--accent,#3d3fbf);font-weight:550;font-size:15px;white-space:nowrap}
.cds-sc{display:flex;gap:4px;padding:0 14px 8px;flex:none}
.cds-sc button{padding:5px 11px;border-radius:999px;font-size:12.5px;font-weight:550;color:var(--muted,#5c5c66)}
.cds-sc button[aria-pressed=true]{background:var(--fg,#18181b);color:var(--bg,#f3f3f4)}
.cds-res{max-height:52vh;overflow:auto;overscroll-behavior:contain;padding:4px 8px 8px}
.cds-h{padding:8px 12px 4px;font-size:12px;color:var(--faint,#92929b)}
.cds-r{display:flex;align-items:center;gap:12px;padding:9px 12px;border-radius:12px;cursor:pointer;color:inherit;text-decoration:none}
.cds-r.on{background:var(--hover-2,rgba(0,0,0,.075))}.cds-r>svg{color:var(--faint,#92929b)}
.cds-tx{min-width:0;flex:1;display:flex;flex-direction:column}
.cds-a{font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cds-b{color:var(--faint,#92929b);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cds mark{background:none;color:var(--accent,#3d3fbf)}
.cds-cp{padding:6px;border-radius:8px;color:var(--muted,#5c5c66);opacity:0}.cds-r.on .cds-cp,.cds-cp:focus-visible{opacity:1}.cds-cp:hover{background:var(--surface,#e7e7ea)}
.cds-ok{font-size:12px;white-space:nowrap}
.cds-e{padding:28px 12px;text-align:center;color:var(--muted,#5c5c66)}.cds-f{color:var(--faint,#92929b);font-size:12.5px;margin-top:4px}
.cds-more{display:block;margin:6px auto 2px;padding:5px 12px;border-radius:999px;font-size:12.5px;color:var(--muted,#5c5c66)}.cds-more:hover{background:var(--surface,#e7e7ea)}
.cds-ft{display:flex;gap:16px;padding:10px 20px 14px;color:var(--faint,#92929b);font-size:12px;flex:none;white-space:nowrap}.cds-ft .n{margin-left:auto;overflow:hidden;text-overflow:ellipsis}
.cds kbd{font:500 11px Inter,system-ui,sans-serif;padding:1px 5px;margin-right:4px;border-radius:6px;background:var(--surface,#e7e7ea);color:var(--muted,#5c5c66)}
@media (hover:none){.cds-cp{opacity:1}.cds-ft .k{display:none}}
@media (max-width:640px){.cds{top:0;left:0;transform:none;width:100%;height:100%;height:100dvh;max-height:none;border-radius:0}.cds-res{max-height:none;flex:1}.cds-x{display:block}.cds-ft .k{display:none}.cds-in input{font-size:16px}}`;

// ------------------------------------------------------------------ mount
interface Mounted {
  el: HTMLElement;
  o: SearchOpts;
  open: boolean;
  ret: Element | null;
}
let m: Mounted | null = null;

function paint() {
  if (!m) return;
  const cur = m;
  const close = () => {
    cur.open = false;
    document.documentElement.style.overflow = "";
    paint();
    (cur.ret as HTMLElement | null)?.focus?.();
  };
  render(cur.open ? h(Palette, { o: cur.o, onClose: close }) : null, cur.el);
}

function show() {
  if (!m || m.open) return;
  m.open = true;
  m.ret = document.activeElement;
  if (matchMedia("(max-width:640px)").matches)
    document.documentElement.style.overflow = "hidden";
  paint();
}

/** Mount (or re-open) the search palette. Idempotent: later calls update opts and open it. */
export function mountSearch(el: HTMLElement, opts: SearchOpts): void {
  if (!document.getElementById("cds-css")) {
    const s = document.createElement("style");
    s.id = "cds-css";
    s.textContent = CSS;
    document.head.append(s);
  }
  if (!m) {
    document.addEventListener("keydown", (e) => {
      if (!m || m.open) return;
      const tg = e.target as HTMLElement;
      const typing = tg.closest?.(
        "input,textarea,select,[contenteditable]:not([contenteditable=false])",
      );
      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") ||
        (e.key === "/" &&
          !typing &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          !(
            window.CD?.pt === "dir" &&
            document.getElementById("filt")?.offsetParent
          ))
      ) {
        e.preventDefault();
        show();
      }
    });
  }
  // keep what was typed into the page's own search box before this chunk arrived
  const a = document.activeElement;
  if (!m && a instanceof HTMLInputElement && a.value && !el.contains(a))
    keepQ = a.value;
  if (opts.q && !m) keepQ = opts.q;
  if (m && m.el !== el) render(null, m.el);
  const ret = m?.ret ?? null;
  const wasOpen = !!m?.open && m.el === el;
  m = { el, o: opts, open: wasOpen, ret };
  if (wasOpen) paint();
  else show();
}
