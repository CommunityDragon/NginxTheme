// Search palette (lazy chunk), mounted by ./index.ts when search.open runs (any [data-search], "/" or
// Ctrl/Cmd+K); the heavy work runs in ./worker.ts.
import { type ComponentChildren, h, render } from "preact";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "preact/hooks";
import { over } from "../../core/scroll.ts";
import type { Hit } from "./engine.ts";
import type { In, Out, State } from "./worker.ts";

interface SearchOpts {
  /** patch folder, e.g. "lol/latest", "lol/pbe", "val/latest" */
  patch: string;
  /** current folder inside the patch, e.g. "game/assets/characters/" ("" = patch root) */
  prefix: string;
  /** translate a key; "" (or the key) when missing, English is used then. Default: CD.L */
  t: (k: string) => string;
  /** text to open with. Default: on the 404 page, the missing name */
  q?: string;
  /** UI language: numbers and plural forms. Default: CD.lang */
  lang?: string;
  /** what opened it: a keyboard user gets focus back there on close */
  from?: Element | null;
  /** opened from the keyboard (a shortcut, or Enter/Space on a button) */
  kb?: boolean;
}

// English, inline: the build keeps palette.* out of the shared English dictionary (other languages
// get them from the lazy dictionary, through o.t). Same text as the "palette" block of en.json
// (search.in, which the scope row borrows, normally comes from the shared one).
const EN: Record<string, string> = {
  "palette.label": "Search files",
  "palette.placeholder": "Search files and folders",
  "palette.folder": "This folder",
  "palette.patch": "Whole patch",
  "palette.noFolder":
    "This folder isn't in the file list, so the whole patch is searched instead.",
  "palette.prep": "Preparing search…",
  "palette.dl": "Downloading the file list…",
  "palette.dlPct": "Downloading the file list… {pct}",
  "palette.dlHint":
    "Only needed once per patch. The list is then kept on this device.",
  "palette.dlFolder":
    "Results from this folder show up as soon as its part of the list arrives.",
  "palette.near": "No exact match, showing results for “{q}”",
  "palette.nearAlso": "Also showing results for “{q}”",
  "palette.folderHint":
    "Only this folder was searched. The file may be elsewhere in the patch.",
  "search.in": "Search in {scope}",
  "palette.partial": "Showing files indexed so far",
  "palette.nResults.one": "{n} result",
  "palette.nResults.other": "{n} results",
  "palette.nMore.one": "{n}+ results",
  "palette.nMore.other": "{n}+ results",
  "palette.empty": "No files match “{q}”.",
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
  "palette.kScope": "folder or patch",
  "palette.kClose": "close",
  "palette.kTab": "Tab",
  "palette.kEsc": "Esc",
};

/** results as shown: in rank order, but while the index is still growing only a few new rows a
 *  time take a place above rows already on screen (the rest join with the next update) */
interface Res {
  items: Hit[];
  total: number;
  /** final: index complete and the ranking settled (no more reordering) */
  fin: boolean;
  /** the total is exact (counting finished) */
  cnt: boolean;
  q: string;
  sc: string;
  /** the folder scope was found in the list */
  found: boolean;
  /** the folder scope is not in the part of the list downloaded so far: no results yet */
  wait?: boolean;
  /** bumped when a new order replaced most of the rows on screen (one soft fade, no sliding) */
  re?: number;
}

/** new rows a provisional update may put above rows already shown */
const MOVES = 3;
/** provisional results: rank order, the chosen row (pin) kept at its place, and at most `moves` new
 *  rows placed among the ones already shown; the rest wait below for the next update. The final
 *  results pass no limit: all in rank order, but the chosen row still stays where it is, so the
 *  list never jumps to wherever its real rank put it */
function settle(
  prev: Hit[],
  next: Hit[],
  pin: string,
  limit: number,
  moves = MOVES,
): Hit[] {
  const had = new Set(prev.map((x) => x.p));
  const out: Hit[] = [];
  const later: Hit[] = [];
  let fresh = 0;
  for (const x of next) {
    if (x.p === pin) continue;
    if (!had.has(x.p) && out.length < prev.length && fresh++ >= moves)
      later.push(x);
    else out.push(x);
  }
  const at = pin ? prev.findIndex((x) => x.p === pin) : -1;
  if (at >= 0) out.splice(Math.min(at, out.length), 0, prev[at]);
  return out.concat(later).slice(0, limit);
}

/** how many of the first rows changed place: new ones, plus the fewest that must move for the old
 *  ones to be in the new order (shifting down to make room does not count) */
function churn(prev: Hit[], next: Hit[], m: number): number {
  const was = new Map(prev.slice(0, m).map((x, i) => [x.p, i]));
  const seq: number[] = [];
  let fresh = 0;
  for (const x of next.slice(0, m)) {
    const i = was.get(x.p);
    if (i === undefined) fresh++;
    else seq.push(i);
  }
  // longest increasing run: the rows that can stay put
  const L: number[] = [];
  for (const v of seq) {
    let lo = 0;
    let hi = L.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (L[mid] < v) lo = mid + 1;
      else hi = mid;
    }
    L[lo] = v;
  }
  return fresh + seq.length - L.length;
}

/** query, scope and results survive closing the palette (until reload) */
let keepQ = "";
/** keepQ is still being typed (core's stand-in field took it while the chunk loaded) */
let typing = false;
let keepScope: "dir" | "all" | null = null;
let keepRes: Res | null = null;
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
const dec = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
/** shorter forms of a missing file name to search instead: without the extension, then without
 *  each last _part, then (a typo at the end) one and two letters fewer; never under 3 letters */
const stemsOf = (name: string) => {
  const out: string[] = [];
  let s = name.trim().toLowerCase();
  const add = (x: string) => {
    if (x.length >= 3 && x !== s && !out.includes(x)) out.push(x);
  };
  const dot = s.lastIndexOf(".");
  if (dot > 0) {
    add(s.slice(0, dot));
    s = s.slice(0, dot);
  }
  for (let i = s.search(/[_-][^_-]*$/); i > 0; i = s.search(/[_-][^_-]*$/)) {
    add(s.slice(0, i));
    s = s.slice(0, i);
  }
  for (let k = 1; k <= 2; k++) add(s.slice(0, -k));
  return out;
};

// a folder inside a patch is an explore listing with the details panel, except League's path views
const PDIR = /^\/[^/]+\/(?:latest|pbe|\d+(?:\.\d+)+)\/.+\/$/;
const VDIR =
  /^\/lol\/[^/]+\/(?:plugins\/rcp-be-lol-game-data\/global\/[^/]+\/v1\/champions|game\/assets\/loadouts\/summoneremblems|plugins\/rcp-fe-lol-static-assets\/global\/[^/]+\/ranked-emblem|cdragon\/tft)\/$/;
/** where a row opens: a file opens in its folder's details panel (#f=name), not as the raw file */
const viewUrl = (u: string) => {
  const i = u.lastIndexOf("/") + 1;
  const dir = u.slice(0, i);
  return i < u.length && PDIR.test(dir) && !VDIR.test(dir)
    ? `${dir}#f=${u.slice(i)}`
    : u;
};

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {}
  // no clipboard API (or refused): the old way, then focus goes back where it was
  const a = document.activeElement as HTMLElement | null;
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.readOnly = true;
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.append(ta);
  ta.focus({ preventScroll: true });
  ta.select();
  try {
    document.execCommand("copy");
  } catch {}
  ta.remove();
  a?.focus({ preventScroll: true });
}

// ------------------------------------------------------------------ worker link
let worker: Worker | null = null;
let lastSt: State | null = null;
const subs = new Set<(m: Out) => void>();
const send = (m: In) => worker?.postMessage(m);
/** peek: read the saved list into memory only (no network); the palette's own open does the rest */
function connect(patch: string, peek = false) {
  if (!worker) {
    worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (e: MessageEvent<Out>) => {
      if (e.data.t === "st") lastSt = e.data.st;
      for (const f of subs) f(e.data);
    };
  }
  send({ t: "open", patch, base: location.origin, peek });
}

/** Get search ready before it opens (the phone menu, a hover or press on a search button): the
 *  worker starts and reads the saved list, so the first key finds it in memory. Same route as
 *  mountSearch. */
export function warmSearch(o: { patch?: string; home?: string }): void {
  const patch = o.patch || o.home || "";
  if (patch) connect(patch, true);
}

// ------------------------------------------------------------------ view
const svg = (d: string) =>
  h("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, h("path", { d }));
const I_SEARCH = "M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16m10 18-4.3-4.3";
const I_FILE =
  "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zm0 0v5h5";
const I_DIR =
  "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z";
const I_COPY =
  "M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1";
const I_CHECK = "M5 12.5l4.5 4.5L19 7";
const I_CLOCK = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m0 4v5l3 2";

/** text[a, b) with the [s, e, s, e, ...] ranges (path coordinates) wrapped in <mark> */
function marked(text: string, a: number, b: number, r: number[]) {
  const out: ComponentChildren[] = [];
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

// ---- the middle cut. CSS's own ellipsis ends wherever a letter stops fitting, so the gap after it
// differed per row and the "/" before the last two folders went with it. Instead the head is
// measured (canvas measures this font as the page lays it out) and cut after a whole letter, so
// every row joins as "…/last/two". cut.w and cut.font are what Palette last measured on screen.
let cvx: CanvasRenderingContext2D | null | undefined;
const cut = { w: 0, font: "", m: new Map<string, number>() };
const tw = (s: string) => cvx?.measureText(s).width ?? 0;
/** where text[a, k) ends before "…" + text[k, b) so the whole line fits; -1 when it all fits */
function cutAt(text: string, a: number, k: number, b: number) {
  const key = `${a},${k},${b},${text}`;
  let e = cut.m.get(key);
  if (e !== undefined) return e;
  e = -1;
  if (cut.w && cvx && tw(text.slice(a, b)) > cut.w) {
    // 2px for rounding (the box width is whole pixels) and kerning across the cut
    const room = cut.w - tw(text.slice(k, b)) - tw("…") - 2;
    let lo = a;
    let hi = k;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (tw(text.slice(a, mid)) <= room) lo = mid;
      else hi = mid - 1;
    }
    // never half of a surrogate pair
    const c = text.charCodeAt(lo - 1);
    e = lo > a && c >= 0xd800 && c < 0xdc00 ? lo - 1 : lo;
  }
  if (cut.m.size > 5000) cut.m.clear();
  cut.m.set(key, e);
  return e;
}

/** a folder path text[a, b): when it is too long the middle gives way, the last two folders stay */
function trail(text: string, a: number, b: number, r: number[] = []) {
  let k = text.lastIndexOf("/", b - 1);
  if (k > a) k = text.lastIndexOf("/", k - 1);
  if (k <= a) return h("span", { class: "cds-bt" }, marked(text, a, b, r));
  const e = cutAt(text, a, k, b);
  // not measured yet (no canvas, or the first frame): CSS cuts it, close enough
  // (.cds-bt does not shrink there: a weighted flex-shrink still clipped both ends in Safari)
  if (e < 0 || e >= k)
    return [
      h("span", { class: "cds-bh" }, marked(text, a, k, r)),
      h("span", { class: "cds-bt" }, marked(text, k, b, r)),
    ];
  return [
    h(
      "span",
      { class: "cds-bh cut" },
      marked(text, a, e, r),
      // a screen reader still reads the whole path
      h("span", { class: "cds-sr" }, text.slice(e, k)),
      h("span", { "aria-hidden": "true" }, "…"),
    ),
    h("span", { class: "cds-bt cut" }, marked(text, k, b, r)),
  ];
}

interface Row {
  key: string;
  /** the file or folder itself (copy link, new tab) */
  url: string;
  /** where Enter / a tap goes */
  view: string;
  icon: string;
  name: ComponentChildren;
  sub: ComponentChildren;
  q?: string;
}

function Palette({
  o,
  out,
  onClose,
}: {
  o: SearchOpts;
  out: boolean;
  onClose: () => void;
}) {
  const lang =
    o.lang || window.CD?.lang || document.documentElement.lang || "en";
  const [nf, pf, pr] = useMemo(() => {
    try {
      return [
        new Intl.NumberFormat(lang),
        new Intl.NumberFormat(lang, { style: "percent" }),
        new Intl.PluralRules(lang),
      ];
    } catch {
      return [
        new Intl.NumberFormat(),
        new Intl.NumberFormat(undefined, { style: "percent" }),
        new Intl.PluralRules(),
      ];
    }
  }, [lang]);
  const tr = (k: string, v?: Record<string, string | number>) => {
    let s = o.t(k);
    if (!s || s === k) s = EN[k] ?? k;
    return v ? s.replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? "")) : s;
  };
  /** plural: k.one / k.few / … / k.other by the UI language's rules, {n} formatted in it */
  const tn = (k: string, n: number) => {
    const s =
      o.t(`${k}.${pr.select(n)}`) ||
      o.t(`${k}.other`) ||
      EN[`${k}.${n === 1 ? "one" : "other"}`];
    return s.replace("{n}", nf.format(n));
  };

  const prefix = normPrefix(o.patch, o.prefix);
  const [q, setQ] = useState(keepQ);
  const [scope, setScope] = useState<"dir" | "all">(keepScope ?? "dir");
  const sc = prefix && scope === "dir" ? prefix : "";
  const [limit, setLimit] = useState(50);
  const [st, setSt] = useState<State | null>(
    lastSt?.patch === o.patch ? lastSt : null,
  );
  const [res, setRes] = useState<Res | null>(() =>
    keepRes && keepRes.q === keepQ && keepRes.sc === sc ? keepRes : null,
  );
  const [sel, setSel] = useState(0);
  const [copied, setCopied] = useState("");
  const [recent, setRecent] = useState(loadRecent);
  const [going, setGoing] = useState(false);
  const [slow, setSlow] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const qid = useRef(0);
  const sent = useRef({ q: "", sc: "", limit: 0 });
  const kbSel = useRef(false);
  const xy = useRef("");
  const tCopy = useRef(0);
  /** path of the row the user chose (not the first row, which is just the default) */
  const pinP = useRef("");
  const focusIn = () => inp.current?.focus({ preventScroll: true });

  useEffect(() => {
    const f = (msg: Out) => {
      if (msg.t === "st") {
        if (msg.st.patch === o.patch) setSt(msg.st);
        return;
      }
      if (msg.id !== qid.current) return;
      const s = sent.current;
      const r = msg.res;
      const fin = r.done && (!r.partial || !!r.settled);
      const cnt = r.done && !r.partial;
      setRes((p) => {
        // the same question as on screen: same text, scope, and folder found (or not)
        const same =
          !!p &&
          p.q === s.q &&
          p.sc === s.sc &&
          p.found === msg.scope &&
          !p.wait &&
          !msg.wait;
        const n: Res = {
          items: r.items,
          // still counting: the number only goes up until it is exact
          total: same && !cnt && p ? Math.max(p.total, r.total) : r.total,
          fin,
          cnt,
          q: s.q,
          sc: s.sc,
          found: msg.scope,
          wait: msg.wait,
          re: p?.re,
        };
        if (same && p) {
          // still indexing or ranking: better matches take their place a few at a time
          if (!fin) n.items = settle(p.items, r.items, pinP.current, s.limit);
          // final: rank order, the row the user is on stays put (until the next key)
          else if (pinP.current)
            n.items = settle(p.items, r.items, pinP.current, s.limit, Infinity);
          // most of what is on screen changed: one fade reads better than rows sliding everywhere
          const k = Math.min(p.items.length, 12);
          if (k && churn(p.items, n.items, k) * 2 > k) n.re = (p.re || 0) + 1;
        }
        keepRes = n;
        return n;
      });
    };
    subs.add(f);
    connect(o.patch);
    return () => {
      subs.delete(f);
      clearTimeout(tCopy.current);
    };
  }, [o.patch]);

  // the 404 page's missing name, when it matches nothing: shorter forms of it are searched instead
  // (alt), while the field keeps what was asked
  const stems = useMemo(() => (o.q ? stemsOf(o.q) : []), [o.q]);
  const [alt, setAlt] = useState("");
  const eq = o.q && q === o.q && alt ? alt : q;
  useEffect(() => {
    const id = ++qid.current;
    sent.current = { q: eq, sc, limit };
    keepQ = q;
    if (prefix) keepScope = scope;
    send({ t: "q", id, q: eq, scope: sc, limit });
    if (!eq.trim()) setRes(null);
  }, [q, eq, sc, limit, o.patch]);

  useLayoutEffect(() => {
    setSel(0);
    if (list.current) list.current.scrollTop = 0;
  }, [q, sc]);

  // the middle cut (trail) needs the path line's width and font: measured after every render, and
  // when they changed the rows are cut again before anything is painted
  const [, reCut] = useState(0);
  useLayoutEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(".cds-b");
    if (!el) return;
    const s = getComputedStyle(el);
    const font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const w = el.clientWidth;
    if (w === cut.w && font === cut.font) return;
    // no canvas (cutAt checks): rows keep the plain CSS ellipsis
    cvx ??= document.createElement("canvas").getContext("2d");
    if (cvx) cvx.font = font;
    cut.w = w;
    cut.font = font;
    cut.m.clear();
    reCut((x) => x + 1);
  });
  // the scope row: the patch, "This folder" with its path, "Whole patch". The path shows the most last
  // folders that fit with "…/" before them, never part of a name, and goes when not even "…/ahri/"
  // fits; when the two buttons don't fit beside the patch the patch goes as well, so a button's own
  // label is never cut ("Dieser Ordner", "Αυτός ο φάκελος" on a 320px phone). Worked out from the
  // texts' widths, not from the row as drawn, so taking a part away never changes the answer (and
  // layout sizes, not boxes: the opening animation scales the dialog)
  const fdRef = useRef<HTMLSpanElement>(null);
  const [fdLab, setFdLab] = useState(prefix);
  const [ptOff, setPtOff] = useState(false);
  useLayoutEffect(() => {
    const fd = fdRef.current;
    const sd = fd?.parentElement;
    const sc = sd?.parentElement;
    const pt = sc?.firstElementChild as HTMLElement | null | undefined;
    const last = sc?.lastElementChild as HTMLElement | null | undefined;
    cvx ??= document.createElement("canvas").getContext("2d");
    const cx = cvx;
    if (!fd || !sd || !sc || !pt || !last || !cx) return;
    const was = cx.font;
    const px = (v: string) => parseFloat(v) || 0;
    /** a text's width in an element's font, with the element's padding and margins */
    const wid = (el: HTMLElement, text: string, box = true) => {
      const s = getComputedStyle(el);
      cx.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      const w = Math.ceil(tw(text));
      return box
        ? w +
            px(s.paddingLeft) +
            px(s.paddingRight) +
            px(s.marginLeft) +
            px(s.marginRight)
        : w;
    };
    const ss = getComputedStyle(sc);
    const gap = px(ss.columnGap);
    const free = sc.clientWidth - px(ss.paddingLeft) - px(ss.paddingRight);
    const btns = wid(sd, tr("palette.folder")) + gap + last.offsetWidth;
    const ptW = wid(pt, o.patch) + gap;
    const off = btns + ptW > free;
    const room =
      free - btns - (off ? 0 : ptW) - px(getComputedStyle(sd).columnGap) - 1;
    const segs = prefix.slice(0, -1).split("/");
    let lab = prefix;
    for (let k = segs.length - 1; k > 0 && wid(fd, lab, false) > room; k--)
      lab = `…/${segs.slice(-k).join("/")}/`;
    if (wid(fd, lab, false) > room) lab = "";
    cx.font = was;
    if (lab !== fdLab) setFdLab(lab);
    if (off !== ptOff) setPtOff(off);
  });
  // a new width (rotation, a scroll bar) or the web font arriving: measure again. The width is
  // compared with the one the rows were cut for, not with the observer's first report: WebKit sends
  // that one late, and after a rotation it is already the new width.
  useEffect(() => {
    const ro =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => {
            // (no rows: the folder button's label is measured again)
            const b = list.current?.querySelector<HTMLElement>(".cds-b");
            if (!b || b.clientWidth !== cut.w) reCut((n) => n + 1);
          })
        : null;
    if (list.current) ro?.observe(list.current);
    const fs = document.fonts;
    const f = () => {
      cut.font = "";
      reCut((n) => n + 1);
    };
    fs?.addEventListener?.("loadingdone", f);
    return () => {
      ro?.disconnect();
      fs?.removeEventListener?.("loadingdone", f);
    };
  }, []);

  // reading the saved index takes a moment; say so only when it is not a moment
  const loading = !st || st.phase === "idb";
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setSlow(true), 350);
    return () => clearTimeout(t);
  }, [loading]);

  // ---- rows: results, or recents when the box is empty
  const rows: Row[] = [];
  const empty = !q.trim();
  let nRecentQ = 0;
  if (empty) {
    for (const x of recent.q)
      rows.push({
        key: `q${x}`,
        url: "",
        view: "",
        icon: I_CLOCK,
        name: x,
        sub: null,
        q: x,
      });
    nRecentQ = rows.length;
    for (const u of recent.f) {
      const dir = u.endsWith("/");
      const p = dec(dir ? u.slice(1, -1) : u.slice(1));
      const ix = p.lastIndexOf("/");
      let sub = p.slice(0, Math.max(ix, 0));
      if (sub.startsWith(`${o.patch}/`)) sub = sub.slice(o.patch.length + 1);
      rows.push({
        key: `f${u}`,
        url: u,
        view: viewUrl(u),
        icon: dir ? I_DIR : I_FILE,
        name: p.slice(ix + 1),
        sub: trail(sub, 0, sub.length),
      });
    }
  } else if (res) {
    for (const x of res.items) {
      const end = x.d ? x.p.length - 1 : x.p.length;
      const url = urlOf(o.patch, x.p);
      rows.push({
        // by file: a row that changes place keeps its element, so it can slide there
        key: `r${url}`,
        url,
        view: viewUrl(url),
        icon: x.d ? I_DIR : I_FILE,
        name: marked(x.p, x.n, end, x.h),
        sub: x.n ? trail(x.p, 0, x.n - 1, x.h) : o.patch,
      });
    }
  }
  const n = rows.length;
  let cur = Math.min(sel, n - 1);
  const selUrl = useRef("");
  const re = res?.re || 0;
  const shownRes = useRef<Res | null>(null);
  const follow = useRef(-1);
  /** where each row sat (px below the list's top edge) just before new results replaced them */
  const flip = useRef<Map<string, number> | null>(null);
  if (res !== shownRes.current) {
    const old = shownRes.current;
    shownRes.current = res;
    flip.current = null;
    // the chosen row stays chosen wherever the new order put it
    if (selUrl.current) {
      const i = rows.findIndex((r) => r.url === selUrl.current);
      if (i >= 0 && i !== cur) follow.current = cur = i;
    }
    // more of the same results: note where the rows are on screen (the DOM still shows the old
    // ones) so the layout effect below can slide them to their new places
    const box = list.current;
    if (box && res && old && !empty && res.q === old.q && res.sc === old.sc) {
      const top = box.getBoundingClientRect().top;
      const at = new Map<string, number>();
      for (const el of box.querySelectorAll<HTMLElement>(".cds-r[data-u]"))
        at.set(el.dataset.u || "", el.getBoundingClientRect().top - top);
      flip.current = at;
    }
  }
  selUrl.current = cur > 0 ? rows[cur]?.url || "" : "";
  pinP.current = !empty && res && cur > 0 ? res.items[cur]?.p || "" : "";
  const reSeen = useRef(re);
  useLayoutEffect(() => {
    if (follow.current >= 0) setSel(follow.current);
    follow.current = -1;
    const at = flip.current;
    flip.current = null;
    const faded = re !== reSeen.current;
    reSeen.current = re;
    const box = list.current;
    if (!box || !at) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = [...box.querySelectorAll<HTMLElement>(".cds-r[data-u]")];
    for (const el of els)
      for (const a of el.getAnimations?.() ?? []) a.cancel();
    const top = box.getBoundingClientRect().top;
    const y = (el: HTMLElement) => el.getBoundingClientRect().top - top;
    // the chosen row keeps its place on screen: the list scrolls by as much as it moved
    const u = selUrl.current;
    const pin = u ? els.find((e) => e.dataset.u === u) : undefined;
    const was = at.get(u);
    if (pin && was !== undefined) box.scrollTop += y(pin) - was;
    if (still) return;
    if (faded) {
      // most rows changed: one soft fade instead of everything sliding
      box.animate?.([{ opacity: 0.4 }, { opacity: 1 }], {
        duration: 180,
        easing: "ease-out",
      });
      return;
    }
    const h = box.clientHeight;
    for (const el of els) {
      const now = y(el);
      if (now > h || now + el.offsetHeight < 0) continue; // out of sight
      const from = at.get(el.dataset.u || "");
      if (from === undefined)
        el.animate?.([{ opacity: 0 }, { opacity: 1 }], {
          duration: 200,
          easing: "ease-out",
        });
      else if (Math.abs(from - now) > 0.5)
        el.animate?.(
          [{ transform: `translateY(${from - now}px)` }, { transform: "none" }],
          { duration: 200, easing: "ease-out" },
        );
    }
  }, [res]);
  const phase = st?.phase;
  const ready = phase === "ready";
  const dl = phase === "net";
  const errK =
    phase === "error"
      ? st?.err === "offline"
        ? "palette.errOffline"
        : st?.err === "missing"
          ? "palette.errMissing"
          : "palette.errFailed"
      : "";
  const canMore =
    !empty && !!res && res.fin && res.total > res.items.length && limit < 1000;
  // these results answer what is in the field (or the shorter form searched for it)
  const now = !empty && res?.q === eq;
  const none = now && !!res && res.fin && !res.items.length;
  // 404: nothing for the missing name yet, a shorter form of it is next
  const nextAlt =
    none && o.q && q === o.q ? (stems[stems.indexOf(alt) + 1] ?? "") : "";
  useLayoutEffect(() => {
    if (nextAlt) setAlt(nextAlt);
  }, [nextAlt]);
  const near = eq !== q && now && !!res?.items.length;

  /** keep el in view inside the result list (never scrolls the page) */
  const keep = (el: HTMLElement | null | undefined, top?: boolean) => {
    const box = list.current;
    if (!box || !el || !box.contains(el)) return;
    const a = top ? 0 : el.offsetTop - 8;
    const b = el.offsetTop + el.offsetHeight + 8;
    if (a < box.scrollTop) box.scrollTop = a;
    else if (b > box.scrollTop + box.clientHeight)
      box.scrollTop = b - box.clientHeight;
  };
  useLayoutEffect(() => {
    if (!kbSel.current || cur < 0) return;
    kbSel.current = false;
    keep(list.current?.querySelector<HTMLElement>(`#cds-o${cur}`), cur === 0);
  }, [cur, n]);

  const samePath = (u: URL) => dec(u.pathname) === dec(location.pathname);
  const go = (r: Row, tab: boolean) => {
    if (r.q !== undefined) {
      setQ(r.q);
      setLimit(50);
      focusIn();
      return;
    }
    remember(q, r.url);
    if (tab) {
      window.open(r.url, "_blank", "noopener");
      return;
    }
    const u = new URL(r.view, location.href);
    if (samePath(u)) {
      // this folder: the details panel picks the file up from the hash
      onClose();
      if (u.hash && u.hash !== location.hash) location.hash = u.hash;
    } else if (r.view === r.url && !r.url.endsWith("/")) {
      onClose();
      location.assign(r.url);
    } else {
      // another explore page: stay up (with a busy bar) until it replaces this one
      setGoing(true);
      location.assign(r.view);
    }
  };
  const doCopy = (r: Row) => {
    if (!r.url) return;
    copy(location.origin + r.url);
    setCopied(r.url);
    clearTimeout(tCopy.current);
    tCopy.current = window.setTimeout(() => setCopied(""), 1600);
  };

  const onKey = (e: KeyboardEvent) => {
    const k = e.key;
    if (k === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.isComposing || e.keyCode === 229) return;
    const tg = e.target as HTMLElement;
    const inInp = tg === inp.current;
    if (k === "Tab") {
      e.preventDefault();
      if (inInp && prefix && !e.shiftKey) {
        setScope((s) => (s === "dir" ? "all" : "dir"));
        return;
      }
      // focus stays inside: the field and the visible buttons, in order
      const f = [
        ...(root.current?.querySelectorAll<HTMLElement>("input,button") ?? []),
      ].filter((x) => x.tabIndex >= 0 && x.getClientRects().length);
      const nx =
        f[(f.indexOf(tg) + (e.shiftKey ? -1 : 1) + f.length) % f.length];
      nx?.focus({ preventScroll: true });
      keep(nx);
      return;
    }
    const edge = k === "Home" || k === "End";
    if (
      k === "ArrowDown" ||
      k === "ArrowUp" ||
      k === "PageDown" ||
      k === "PageUp" ||
      (edge && (e.ctrlKey || e.metaKey || !inInp || empty))
    ) {
      e.preventDefault();
      if (!n) return;
      let i = 0;
      if (k === "End") i = n - 1;
      else if (k === "PageDown") i = Math.min(n - 1, cur + 8);
      else if (k === "PageUp") i = Math.max(0, cur - 8);
      else if (k === "ArrowUp") i = cur <= 0 ? n - 1 : cur - 1;
      else if (k === "ArrowDown") {
        if (cur < n - 1) i = cur + 1;
        else if (canMore) {
          setLimit((l) => l + 100);
          i = n;
        }
      }
      kbSel.current = true;
      setSel(i);
      if (!inInp) focusIn();
      return;
    }
    if (k === "Enter" && inInp) {
      e.preventDefault();
      const r = rows[cur];
      if (!r) return;
      if (e.shiftKey) doCopy(r);
      else go(r, e.ctrlKey || e.metaKey);
    }
  };
  // presses inside never take focus from the field (taps on rows and buttons still click)
  const onDown = (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    if (t === inp.current) return;
    if (t === list.current && e.offsetX >= t.clientWidth) return; // its scroll bar
    e.preventDefault();
  };

  // ---- status
  const pct = dl && st && st.pct >= 0 ? st.pct : -1;
  const dlLine = () => {
    // "0%" reads as stuck: the number joins once there is one to show
    if (pct < 0.01) return tr("palette.dl");
    const s = tr("palette.dlPct");
    const i = s.indexOf("{pct}");
    const p = h("span", { class: "cds-pc" }, pf.format(pct));
    return i < 0 ? s : [s.slice(0, i), p, s.slice(i + 5)];
  };
  const loadBlock = (txt: ComponentChildren, hint = "") =>
    h(
      "div",
      { class: "cds-e cds-ld" },
      h("div", null, txt),
      hint ? h("div", { class: "cds-f" }, tr(hint)) : null,
    );

  const list_: ComponentChildren[] = rows.map((r, i) =>
    h(
      "a",
      {
        id: `cds-o${i}`,
        key: r.key,
        role: "option",
        tabIndex: -1,
        "aria-selected": i === cur,
        class: i === cur ? "cds-r on" : "cds-r",
        href: r.url || undefined,
        "data-u": r.url || undefined,
        onMouseMove: (e: MouseEvent) => {
          // only a real move: the list scrolling under a resting pointer is not a choice
          const p = `${e.screenX},${e.screenY}`;
          if (p === xy.current) return;
          xy.current = p;
          kbSel.current = false;
          if (i !== cur) setSel(i);
        },
        onClick: (e: MouseEvent) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) {
            if (r.url) remember(q, r.url);
            return; // the browser opens it in a new tab or window
          }
          e.preventDefault();
          go(r, false);
        },
        onAuxClick: () => r.url && remember(q, r.url),
      },
      svg(r.icon),
      h(
        "span",
        { class: "cds-tx" },
        h("span", { class: "cds-a" }, r.name),
        r.sub ? h("span", { class: "cds-b" }, r.sub) : null,
      ),
      r.url
        ? h(
            "span",
            {
              class: copied === r.url ? "cds-cp ok" : "cds-cp",
              // a pointer shortcut inside the option, so no control of its own (an option holds no
              // interactive child): keyboards and screen readers use Shift+Enter
              "aria-hidden": "true",
              title: tr("palette.copy"),
              onClick: (e: MouseEvent) => {
                e.preventDefault();
                e.stopPropagation();
                doCopy(r);
              },
            },
            svg(copied === r.url ? I_CHECK : I_COPY),
          )
        : null,
    ),
  );
  // recents: two labelled groups of options inside the listbox
  const group = (id: string, label: string, opts: ComponentChildren[]) =>
    opts.length
      ? h(
          "div",
          { role: "group", key: id, "aria-labelledby": id },
          h("div", { class: "cds-h", id, role: "presentation" }, tr(label)),
          opts,
        )
      : null;
  const listKids: ComponentChildren = empty
    ? [
        group("cds-hq", "palette.recent", list_.slice(0, nRecentQ)),
        group("cds-hf", "palette.opened", list_.slice(nRecentQ)),
      ]
    : list_;

  let body: ComponentChildren = null;
  if (errK)
    body = h(
      "div",
      { class: "cds-e" },
      h("div", null, tr(errK)),
      st?.err !== "missing"
        ? h(
            "button",
            {
              class: "cds-btn",
              type: "button",
              onClick: () => {
                send({ t: "retry" });
                focusIn();
              },
            },
            tr("palette.retry"),
          )
        : null,
    );
  else if (n)
    body = [
      // the folder is not in the list at all (it is complete, or already past it): whole patch
      sc && res && !res.found && !res.wait
        ? h("div", { class: "cds-h cds-nt", key: "nf" }, tr("palette.noFolder"))
        : null,
      near
        ? h(
            "div",
            { class: "cds-h cds-nt", key: "nr" },
            tr("palette.near", { q: eq }),
          )
        : null,
      h(
        "div",
        {
          id: "cds-list",
          key: "l",
          role: "listbox",
          "aria-label": tr("palette.label"),
        },
        listKids,
      ),
      canMore
        ? h(
            "button",
            {
              class: "cds-more",
              type: "button",
              key: "more",
              onClick: () => {
                setLimit((l) => l + 100);
                focusIn();
              },
            },
            tr("palette.more"),
          )
        : empty
          ? h(
              "button",
              {
                class: "cds-more",
                type: "button",
                key: "clr",
                onClick: () => {
                  saveRecent({ q: [], f: [] });
                  setRecent({ q: [], f: [] });
                  focusIn();
                },
              },
              tr("palette.clear"),
            )
          : null,
    ];
  // this folder's part of the list is still on its way: results wait for it, not a fallback
  else if (now && res?.wait)
    body = loadBlock(dl ? dlLine() : tr("palette.prep"), "palette.dlFolder");
  // (also while the list downloads, once the folder searched is complete in it)
  else if (none && !nextAlt && (ready || dl))
    body = h(
      "div",
      { class: "cds-e" },
      h("div", null, tr("palette.empty", { q: q.trim() })),
      sc && res?.found
        ? [
            h("div", { class: "cds-f", key: "fh" }, tr("palette.folderHint")),
            h(
              "button",
              {
                class: "cds-btn",
                type: "button",
                key: "fb",
                onClick: () => {
                  setScope("all");
                  focusIn();
                },
              },
              tr("palette.patch"),
            ),
          ]
        : h("div", { class: "cds-f" }, tr("palette.emptyHint")),
    );
  // with a query in a folder, what matters is when that folder's results come
  else if (dl)
    body = loadBlock(
      dlLine(),
      sc && !empty ? "palette.dlFolder" : "palette.dlHint",
    );
  // reading the saved list (or not started yet): nothing to say unless it takes a while
  else if (empty && ready)
    body = h(
      "div",
      { class: "cds-e" },
      h("div", { class: "cds-f" }, tr("palette.emptyHint")),
    );
  else if (!empty && loading && slow) body = loadBlock(tr("palette.prep"));

  let stat = "";
  let live = "";
  if (errK) live = tr(errK);
  // results final before the list is (a folder already complete in it) count like any others
  else if (dl && !(now && res?.fin)) {
    if (!empty && n) stat = tr("palette.partial");
    else if (n) stat = tr("palette.dl");
    live = tr("palette.dl");
  } else if ((ready || dl) && now && res) {
    // no match: the body says so, the footer stays quiet (and a shorter form is tried first)
    if (none) live = nextAlt ? "" : tr("palette.empty", { q: q.trim() });
    else {
      stat = res.cnt
        ? tn("palette.nResults", res.total)
        : res.total
          ? tn("palette.nMore", res.total)
          : "";
      if (res.cnt) live = near ? tr("palette.near", { q: eq }) : stat;
    }
  }
  if (copied) live = tr("palette.copied");

  // keys with nothing to act on (no rows; no link to copy) fade out where they stand: nothing moves
  const hint = (key: string, l: string, off = false) =>
    h("span", { class: off ? "k na" : "k" }, h("kbd", null, key), tr(l));
  const bar = dl || going;
  const ind = going || (dl && pct < 0);

  return h(
    "div",
    { class: out ? "cds-w bye" : "cds-w" },
    h("div", { class: "cds-scrim", onClick: onClose }),
    h(
      "div",
      {
        ref: root,
        class: "cds",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": tr("palette.label"),
        onKeyDown: onKey,
        onMouseDown: onDown,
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
          "aria-expanded": n > 0,
          "aria-autocomplete": "list",
          "aria-controls": n ? "cds-list" : undefined,
          "aria-activedescendant": cur >= 0 ? `cds-o${cur}` : undefined,
          // Enter opens, Shift+Enter copies the link (the footer shows both)
          "aria-keyshortcuts": "Shift+Enter",
          autocomplete: "off",
          autocapitalize: "off",
          spellcheck: false,
          enterKeyHint: "go",
          onInput: (e: Event) => {
            setQ((e.currentTarget as HTMLInputElement).value);
            setLimit(50);
          },
        }),
        h(
          "button",
          { class: "cds-x", type: "button", onClick: onClose },
          tr("palette.cancel"),
        ),
        h(
          "div",
          {
            class: `cds-pb${bar ? " on" : ""}${ind ? " ind" : ""}`,
            "aria-hidden": "true",
          },
          h("i", {
            style: ind
              ? undefined
              : { transform: `scaleX(${dl ? Math.max(pct, 0.02) : 1})` },
          }),
        ),
      ),
      // where the search looks: always the patch, and in a folder a choice of that folder or all of it
      h(
        "div",
        {
          class: "cds-sc",
          role: "group",
          "aria-label": tr("search.in", { scope: o.patch }),
        },
        h(
          "span",
          {
            class: prefix && ptOff ? "cds-pt cds-off" : "cds-pt",
            "aria-hidden": "true",
          },
          o.patch,
        ),
        prefix
          ? [
              h(
                "button",
                {
                  type: "button",
                  key: "d",
                  class: "cds-sd",
                  "aria-pressed": !!sc,
                  title: `/${o.patch}/${prefix}`,
                  onClick: () => {
                    setScope("dir");
                    focusIn();
                  },
                },
                tr("palette.folder"),
                // its path, or as many of its last folders as fit ("…/ahri/"); read out in full
                h(
                  "span",
                  { ref: fdRef, class: fdLab ? "cds-fd" : "cds-fd cds-z" },
                  fdLab === prefix
                    ? prefix
                    : [
                        h("span", { key: "v", "aria-hidden": "true" }, fdLab),
                        h("span", { key: "s", class: "cds-sr" }, prefix),
                      ],
                ),
              ),
              h(
                "button",
                {
                  type: "button",
                  key: "a",
                  "aria-pressed": !sc,
                  onClick: () => {
                    setScope("all");
                    focusIn();
                  },
                },
                tr("palette.patch"),
              ),
            ]
          : null,
      ),
      h("div", { ref: list, class: "cds-res" }, body),
      h(
        "div",
        { class: "cds-ft" },
        h(
          "div",
          { class: "cds-ks" },
          hint(tr("palette.kEsc"), "palette.kClose"),
          prefix ? hint(tr("palette.kTab"), "palette.kScope") : null,
          hint("↑↓", "palette.kMove", !n),
          hint("↵", "palette.kOpen", !n),
          hint("⇧↵", "palette.kCopy", !rows.some((x) => x.url)),
        ),
        h("span", { class: "n" }, stat),
      ),
      h("div", { class: "cds-sr", role: "status" }, live),
    ),
  );
}

// ------------------------------------------------------------------ styles
// On phones the scrim is opaque: Safari's bars and the keyboard sit over the strip below the
// visual viewport, and the page must not show through there while the palette opens or types.
const CSS = `.cds-scrim{position:fixed;inset:0;z-index:70;background:rgba(15,15,20,.32);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);animation:cds-fi .18s ease-out}.dark .cds-scrim{background:rgba(0,0,0,.55)}
.cds{position:fixed;z-index:80;left:0;right:0;margin:0 auto;top:calc(var(--vvt,0px) + 13vh);width:min(660px,calc(100vw - 32px));height:min(540px,calc(var(--vvh,100vh) - 13vh - 32px));display:flex;flex-direction:column;border-radius:24px;overflow:hidden;background:var(--elev,#fff);color:var(--fg,#18181b);box-shadow:var(--shadow,0 30px 70px -24px rgba(0,0,0,.18)),var(--edge,0 0 0 1px rgba(0,0,0,.075));font:14px/1.4 Inter,system-ui,sans-serif;text-align:left;animation:cds-in .2s cubic-bezier(.2,.8,.2,1)}
.bye .cds{animation:cds-out .14s ease-in forwards;pointer-events:none}.bye .cds-scrim{animation:cds-fo .14s ease-in forwards;pointer-events:none}
@keyframes cds-in{from{opacity:0;transform:translateY(-6px) scale(.98)}}@keyframes cds-out{to{opacity:0;transform:translateY(-4px) scale(.98)}}
@keyframes cds-fi{from{opacity:0}}@keyframes cds-fo{to{opacity:0}}@keyframes cds-up{from{opacity:0;transform:translateY(12px)}}@keyframes cds-dn{to{opacity:0;transform:translateY(8px)}}
@keyframes cds-ind{from{transform:translateX(-100%)}to{transform:translateX(340%)}}
.cds svg{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
.cds button{font:inherit;border:0;background:none;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cds-in{position:relative;display:flex;align-items:center;gap:12px;padding:0 20px;height:62px;flex:none;color:var(--muted,#5c5c66)}
.cds-in input{flex:1;min-width:0;height:100%;padding:0;border:0;outline:0;background:none;font:inherit;font-size:17px;color:var(--fg,#18181b)}
.cds-x{display:none;padding:0 4px 0 8px;min-height:44px;color:var(--accent,#3d3fbf);font-weight:550;font-size:15px;white-space:nowrap}
.cds-pb{position:absolute;left:0;right:0;bottom:0;height:2px;overflow:hidden;opacity:0;transition:opacity .3s ease-out}.cds-pb.on{opacity:1}
.cds-pb i{position:absolute;inset:0;background:var(--accent,#3d3fbf);transform-origin:0 50%;transition:transform .2s linear}
.cds-pb.ind i{right:auto;width:30%;transition:none;animation:cds-ind 1.1s cubic-bezier(.4,0,.2,1) infinite}
.cds-sc{display:flex;align-items:center;gap:4px;min-width:0;padding:0 14px 8px;flex:none}
.cds-sc button{display:inline-flex;align-items:center;gap:6px;flex:none;min-width:0;padding:5px 11px;border-radius:999px;font-size:12.5px;font-weight:550;color:var(--muted,#5c5c66);white-space:nowrap;transition:background-color .15s ease-out,color .15s ease-out}
.cds-sc button[aria-pressed=true]{background:var(--fg,#18181b);color:var(--bg,#f3f3f4)}
.cds-sc .cds-sd{flex:0 1 auto}.cds-fd{min-width:0;overflow:hidden;text-overflow:ellipsis;font-weight:450;opacity:.75}.cds-z{margin-left:-6px}.cds-off{display:none}
.cds-pt{flex:none;max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 6px;font-size:12px;font-weight:450;color:var(--muted,#5c5c66);font-variant-numeric:tabular-nums}.cds-pt:not(:last-child){margin-right:6px;padding-right:13px;background:linear-gradient(var(--surface-2,#ddd),var(--surface-2,#ddd)) 100% 50%/1px 14px no-repeat}
.cds-nt{animation:cds-fi .2s ease-out}
.cds-res{position:relative;flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:4px 8px 8px}
.cds-h{padding:8px 12px 4px;font-size:12px;color:var(--muted,#5c5c66)}
.cds-r{display:flex;align-items:center;gap:12px;padding:9px 12px;border-radius:12px;cursor:pointer;color:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}
.cds-r.on{background:var(--hover-2,rgba(0,0,0,.075))}.cds-r>svg{color:var(--muted,#5c5c66)}
.cds-tx{min-width:0;flex:1;display:flex;flex-direction:column}
.cds-a{font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cds-b{display:flex;min-width:0;color:var(--muted,#5c5c66);font-size:12.5px;white-space:nowrap}
.cds-bh,.cds-bt{min-width:0;overflow:hidden;text-overflow:ellipsis}.cds-bh{flex:0 1 auto}.cds-bt{flex:none;max-width:100%}.cds-bh.cut{flex:none}.cds-bt.cut{flex:0 1 auto}
.cds mark{background:none;color:var(--accent,#3d3fbf)}
.cds-cp{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:8px;color:var(--muted,#5c5c66);opacity:0;cursor:pointer;transition:opacity .12s}
.cds-r.on .cds-cp,.cds-cp.ok{opacity:1}.cds-cp:hover{background:var(--surface,#e7e7ea);color:var(--fg,#18181b)}.cds-cp.ok{color:var(--accent,#3d3fbf)}
.cds-e{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:100%;padding:24px 16px;text-align:center;color:var(--muted,#5c5c66);text-wrap:balance}
.cds-f{font-size:12.5px;max-width:42ch}.cds-ld{animation:cds-fi .25s ease-out}
.cds-pc{display:inline-block;min-width:3.6em;text-align:start;font-variant-numeric:tabular-nums}
.cds-more{display:block;margin:6px auto 2px;padding:6px 14px;border-radius:999px;font-size:12.5px;color:var(--muted,#5c5c66)}.cds-more:hover{background:var(--surface,#e7e7ea);color:var(--fg,#18181b)}.cds-e .cds-more{margin-top:8px}
.cds .cds-btn{display:inline-flex;align-items:center;justify-content:center;height:36px;margin-top:12px;padding:0 16px;border-radius:11px;background:var(--hover-2,rgba(0,0,0,.075));color:var(--fg,#18181b);font-weight:550;font-size:13.5px;transition:background-color .15s ease-out}.cds .cds-btn:hover{background:var(--surface-2,#ddd)}
.cds-ft{display:flex;align-items:center;gap:16px;height:42px;padding:0 20px 2px;flex:none;color:var(--muted,#5c5c66);font-size:12px;white-space:nowrap}
.cds-ks{flex:1 1 0;min-width:0;height:20px;overflow:hidden;display:flex;flex-wrap:wrap;column-gap:16px}.cds-ks .k{display:inline-flex;align-items:center;height:20px;transition:opacity .15s ease-out,visibility .15s}.cds-ks .na{opacity:0;visibility:hidden}
.cds-ft .n{flex:none;max-width:100%;margin-left:auto;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.cds kbd{font:500 11px/16px Inter,system-ui,sans-serif;padding:1px 5px;margin-right:5px;border-radius:6px;background:var(--surface,#e7e7ea);color:var(--muted,#5c5c66)}
.cds-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (hover:none){.cds-cp{opacity:1;width:44px;height:44px;margin:-7px -8px -7px 0}.cds-r{min-height:52px}.cds-sc button{min-height:44px;padding:0 16px}.cds-more{min-height:44px}.cds .cds-btn{height:44px}.cds-ks{display:none}.cds-in{padding-right:12px}.cds-x{display:block}}
@media (max-width:360px){.cds-sc button{padding-left:12px;padding-right:12px}}@media (max-width:300px){.cds-sc button{padding-left:9px;padding-right:9px}}
@media (max-width:640px),(max-height:480px){.cds{top:var(--vvt,0px);width:auto;height:var(--vvh,100%);border-radius:0;box-shadow:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}.kbd .cds{padding-bottom:0}.cds-scrim,.dark .cds-scrim{background:var(--elev,#fff);-webkit-backdrop-filter:none;backdrop-filter:none;animation-duration:.09s}.cds{animation:cds-up .18s cubic-bezier(.2,.8,.2,1) .07s backwards}.bye .cds{animation:cds-dn .1s ease-in forwards}.bye .cds-scrim{animation:cds-fo .12s ease-out .08s forwards}.cds-in{padding:0 12px 0 18px;height:56px}.cds-x{display:block}}
@media (max-width:47.99rem){html.edge .cds-scrim{overscroll-behavior:contain;touch-action:none}}
@media (prefers-reduced-motion:reduce){.cds,.cds-scrim,.cds-ld,.cds-nt,.cds-pb.ind i{animation:none!important}.cds-pb,.cds-pb i,.cds-cp,.cds-sc button{transition:none}}`;

// ------------------------------------------------------------------ mount
interface Mounted {
  el: HTMLElement;
  o: SearchOpts;
  open: boolean;
  /** closing: the palette plays its exit before it goes */
  out: boolean;
  ret: Element | null;
  kb: boolean;
}
let m: Mounted | null = null;
let tOut = 0;

// the page under the palette stays still without a scroll bar jump; on iPhone Safari 26
// (over() > 0) html overflow stays normal so WebKit paints .cds-scrim past 100dvh behind the URL bar
let saved: { o: string; g: string; y: number } | null = null;
function lock(on: boolean) {
  const de = document.documentElement;
  if (on) {
    if (saved) return;
    saved = {
      o: de.style.overflow,
      g: de.style.scrollbarGutter,
      y: scrollY,
    };
    if (innerWidth > de.clientWidth) de.style.scrollbarGutter = "stable";
    if (!over()) de.style.overflow = "hidden";
  } else if (saved) {
    const s = saved;
    saved = null;
    de.style.overflow = s.o;
    de.style.scrollbarGutter = s.g;
    if (Math.abs(scrollY - s.y) > 1) scrollTo(0, s.y);
  }
}

// sized to what is visible: the on-screen keyboard never covers the results or the count
let vvOn = false;
const vvf = () => {
  const v = window.visualViewport;
  if (!v || !m) return;
  const s = m.el.style;
  s.setProperty("--vvt", `${v.offsetTop}px`);
  s.setProperty("--vvh", `${v.height}px`);
  m.el.classList.toggle(
    "kbd",
    document.documentElement.clientHeight - v.height > 120,
  );
};
function track(on: boolean) {
  const v = window.visualViewport;
  if (!v || on === vvOn) return;
  vvOn = on;
  for (const ev of ["resize", "scroll"])
    if (on) v.addEventListener(ev, vvf);
    else v.removeEventListener(ev, vvf);
  if (on) vvf();
}

function paint() {
  if (!m) return;
  render(
    m.open || m.out
      ? h(Palette, { o: m.o, out: m.out, onClose: () => close() })
      : null,
    m.el,
  );
}

function focusInput() {
  const i = m?.el.querySelector<HTMLInputElement>(".cds-in input");
  if (!i) return;
  i.focus({ preventScroll: true });
  // with a mouse, typing replaces the kept query; on touch, or while it is still being typed, the
  // caret goes to its end
  if (!typing && matchMedia("(hover:hover)").matches) i.select();
  else i.setSelectionRange(i.value.length, i.value.length);
  typing = false;
}

function show() {
  if (!m) return;
  clearTimeout(tOut);
  // a popover left open would sit above the palette
  try {
    for (const p of document.querySelectorAll<HTMLElement>(":popover-open"))
      p.hidePopover();
  } catch {}
  m.open = true;
  m.out = false;
  lock(true);
  track(true);
  paint();
  // in the same task as the tap or key: iOS keeps the keyboard up (core hands focus over from its
  // stand-in field when the chunk was still loading)
  focusInput();
  // the palette is up: the phone menu sheet (navmenu) closes behind it
  document.dispatchEvent(new Event("cd:search-open"));
}

const shown = (x: Element | null): x is HTMLElement =>
  x instanceof HTMLElement && x.isConnected && x.getClientRects().length > 0;

function close(now = false) {
  if (!m?.open) return;
  const cur = m;
  cur.open = false;
  // a keyboard user gets focus back where it was (or on the menu button, when that was the phone
  // menu's row); after a tap or a click nothing keeps focus: no ring, no keyboard
  const back = cur.kb
    ? [cur.ret, document.getElementById("projBtn")].find(shown)
    : undefined;
  const a = document.activeElement;
  if (back && back !== document.body) back.focus({ preventScroll: true });
  else if (a instanceof HTMLElement && cur.el.contains(a)) a.blur();
  const fin = () => {
    clearTimeout(tOut);
    if (m !== cur || cur.open) return;
    cur.out = false;
    paint();
    lock(false);
    track(false);
  };
  if (now || matchMedia("(prefers-reduced-motion: reduce)").matches) fin();
  else {
    cur.out = true;
    paint();
    // phones fade through the opaque scrim: the sheet goes first, then the scrim (CSS)
    tOut = window.setTimeout(
      fin,
      matchMedia("(max-width:640px),(max-height:480px)").matches ? 210 : 140,
    );
  }
}

/** Mount (or re-open) the search palette. Idempotent: later calls update opts and open it, or
 *  (when it is open) put focus back in its field.
 *  `el`: the host; null means #searchRoot (made when missing).
 *  `o`: core hands over its route as is (plus `from` and `kb`), so `home`, the channel searched
 *  outside a patch, stands in for an empty `patch`. `t`, `lang` and `q` (the 404 page's missing
 *  name) left out come from window.CD, which core does not pass. */
export function mountSearch(
  el: HTMLElement | null,
  o: Partial<SearchOpts> & { home?: string },
): void {
  const CD = window.CD;
  if (!el) {
    el = document.getElementById("searchRoot");
    if (!el) {
      el = document.createElement("div");
      el.id = "searchRoot";
      document.body.append(el);
    }
  }
  const opts: SearchOpts = {
    t: (k) => CD?.L?.[k] || "",
    lang: CD?.lang,
    q: CD?.pt === "nf" ? CD.seg[CD.seg.length - 1] : undefined,
    ...o,
    patch: o.patch || o.home || "",
    prefix: o.prefix || "",
  };
  if (!document.getElementById("cds-css")) {
    const s = document.createElement("style");
    s.id = "cds-css";
    s.textContent = CSS;
    document.head.append(s);
  }
  if (!m) {
    // leaving the page: gone at once, so a page restored from the back/forward cache is unlocked
    addEventListener("pagehide", () => close(true));
    // Esc with focus outside the palette (a screen reader can move it there)
    document.addEventListener("keydown", (e) => {
      if (m?.open && e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        close();
      }
    });
    if (opts.q) keepQ = opts.q;
    // anything typed before the chunk arrived: core's stand-in field, or the page's own box
    const a = document.activeElement;
    if (a instanceof HTMLInputElement && a.value && !el.contains(a)) {
      keepQ = a.value;
      typing = true;
    }
  }
  if (!m || m.el !== el) {
    if (m) render(null, m.el);
    m = { el, o: opts, open: false, out: false, ret: null, kb: false };
  }
  m.o = opts;
  if (m.open) {
    paint();
    focusInput();
    return;
  }
  m.ret = opts.from ?? document.activeElement;
  m.kb = !!opts.kb;
  show();
}
