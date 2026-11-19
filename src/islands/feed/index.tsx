// Recent updates, from what raw already serves (no server change):
//   /json/lol/        nginx's JSON autoindex of the root: one folder per patch, mtime = when it shipped
//   /json/lol/pbe/    newest mtime inside pbe/ = the last pbe update
//   /lol/pbe/content-metadata.json   pbe version + build number
//   /status.live.txt  "2026-11-18T16:00:03Z done", written by the updater on every check
// The digest is a few hundred bytes, so it lives in localStorage (cd.feed; core reads its patch
// list for the patch popover). Cached copies render at once; a stale one is refreshed in the
// background and re-rendered.
import "./feed.css";
import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";

interface Digest {
  /** fetched at */
  at: number;
  /** newest patch folders first: [name, shipped at] */
  p: [string, number][];
  /** patch folders kept, oldest one */
  n: number;
  o?: [string, number];
  /** last pbe change, pbe version + build */
  pt?: number;
  pv?: string;
  pb?: string;
  /** updater's last check */
  c?: number;
}

const KEY = "cd.feed";
const TTL = 30 * 6e4;
const d = document;
const isPatch = (s: string) => /^\d+\.\d+$/.test(s);
const num = (s: string) => s.split(".").map(Number);
const cmp = (a: string, b: string) => {
  const [x, y] = [num(a), num(b)];
  return x[0] - y[0] || x[1] - y[1];
};

type Entry = { name: string; type: string; mtime: string };
const json = <T,>(u: string) =>
  fetch(u).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(r)));
const meta = (c: string) =>
  json<{ version?: string }>(`/lol/${c}/content-metadata.json`)
    .then((j) => /^(\d+\.\d+)\.(\d+)/.exec(j.version || "") || [])
    .catch(() => [] as string[]);

async function fetchDigest(): Promise<Digest> {
  const [root, pbe, pm, st] = await Promise.all([
    json<Entry[]>("/json/lol/"),
    json<Entry[]>("/json/lol/pbe/").catch(() => [] as Entry[]),
    meta("pbe"),
    fetch("/lol/status.live.txt")
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => ""),
  ]);
  const ps = root
    .filter((e) => e.type === "directory" && isPatch(e.name))
    .map((e) => [e.name, Date.parse(e.mtime)] as [string, number])
    .sort((a, b) => cmp(b[0], a[0]));
  const pt = Math.max(0, ...pbe.map((e) => Date.parse(e.mtime) || 0));
  const c = Date.parse(st.split(/\s/)[0]);
  return {
    at: Date.now(),
    p: ps.slice(0, 6),
    n: ps.length,
    o: ps[ps.length - 1],
    pt: pt || undefined,
    pv: pm[1],
    pb: pm[2],
    c: c || undefined,
  };
}

// "12 minutes ago", "3 hours ago", "Yesterday", then "18 Nov" ("11 Jan 2025" in another year)
function when(ts: number, lang: string): string {
  const ago = Date.now() - ts;
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  let s: string;
  if (ago < 36e5) s = rtf.format(-Math.max(1, Math.round(ago / 6e4)), "minute");
  else if (ago < 864e5) s = rtf.format(-Math.round(ago / 36e5), "hour");
  else if (ago < 2 * 864e5) s = rtf.format(-1, "day");
  else {
    const o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
    if (new Date(ts).getFullYear() !== new Date().getFullYear())
      o.year = "numeric";
    s = new Date(ts).toLocaleDateString(lang === "en" ? "en-GB" : lang, o);
  }
  return s;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  txt = "",
): HTMLElementTagNameMap[K] => {
  const n = d.createElement(tag);
  if (cls) n.className = cls;
  if (txt) n.textContent = txt;
  return n;
};

function renderFeed(box: HTMLElement, g: Digest, CD: CDGlobal) {
  const f = CD.f;
  const items: [number, string, string, string][] = [];
  if (g.pt && g.pv)
    items.push([
      g.pt,
      "/lol/pbe/",
      f(t("feed.pbe"), { v: g.pv }),
      f(t("feed.pbeMeta"), { v: g.pv, b: g.pb || "?" }),
    ]);
  g.p.slice(0, 4).forEach(([v, ts], i) => {
    const prev = g.p[i + 1]?.[0];
    const next = g.p[i - 1]?.[0];
    items.push(
      i === 0
        ? [
            ts,
            "/lol/latest/",
            f(t("feed.live"), { v }),
            prev ? `latest/ → ${v}` : "",
          ]
        : [
            ts,
            `/lol/${v}/`,
            f(t("feed.old"), { v }),
            f(t("feed.oldMeta"), { v, next: next || "" }),
          ],
    );
  });
  items.sort((a, b) => b[0] - a[0]);
  const badge = d.querySelector<HTMLImageElement>(
    "#gpop [data-g=lol] img",
  )?.src;
  box.replaceChildren(
    ...items.map(([ts, href, title, sub]) => {
      const a = el("a", "fi");
      a.href = href;
      a.style.setProperty("--gc", "#22c3dd");
      const tm = el("time", "", cap(when(ts, CD.lang)));
      tm.dateTime = new Date(ts).toISOString();
      const body = el("span");
      body.append(el("b", "", title));
      if (sub) body.append(el("span", "fm", sub));
      const gt = el("span", "gt");
      if (badge) {
        const img = el("img", "gi");
        img.src = badge;
        img.alt = "";
        gt.append(img);
      }
      gt.append("LoL");
      a.append(tm, body, gt);
      return a;
    }),
  );
}

function renderFacts(dl: HTMLElement, g: Digest, CD: CDGlobal) {
  const lang = CD.lang === "en" ? "en-GB" : CD.lang;
  const rows: [string, string][] = [
    [t("home.kept"), g.n.toLocaleString(CD.lang)],
  ];
  if (g.o)
    rows.push([
      t("home.oldest"),
      `${g.o[0]}, ${new Date(g.o[1]).toLocaleDateString(lang, { month: "long", year: "numeric" })}`,
    ]);
  if (g.p[0])
    rows.push([
      t("home.livePatch"),
      `${g.p[0][0]}, ${when(g.p[0][1], CD.lang)}`,
    ]);
  if (g.pv) rows.push([cap(t("games.onPbe")), g.pv]);
  if (g.c) rows.push([t("home.checked"), cap(when(g.c, CD.lang))]);
  dl.replaceChildren(
    ...rows.map(([k, v]) => {
      const row = el("div");
      row.append(el("dt", "", k), el("dd", "", v));
      return row;
    }),
  );
}

// LoL landing: the channel rows say when each one last changed
function renderRows(g: Digest, CD: CDGlobal) {
  const set = (sel: string, txt: string) => {
    const m = d.querySelector<HTMLElement>(`.game-only ${sel} .meta`);
    if (!m || !txt) return;
    m.removeAttribute("data-i");
    m.textContent = txt;
  };
  if (g.p[0])
    set(
      '.chrow[href="/lol/latest/"]',
      CD.f(t("home.updated"), { ago: when(g.p[0][1], CD.lang) }),
    );
  if (g.pt)
    set(
      '.chrow[href="/lol/pbe/"]',
      CD.f(t("home.updated"), { ago: when(g.pt, CD.lang) }),
    );
}

export default async function mount({ CD }: IslandCtx) {
  let g: Digest | null = null;
  try {
    g = JSON.parse(CD.get(KEY) || "null");
  } catch {}
  const feed = d.getElementById("feed");
  const facts = d.getElementById("facts");
  const draw = (x: Digest) => {
    if (CD.pt === "home") {
      if (feed) renderFeed(feed, x, CD);
      if (facts) renderFacts(facts, x, CD);
    } else renderRows(x, CD);
  };
  if (g?.p?.length) draw(g);
  if (g && Date.now() - g.at < TTL) return;
  try {
    const next = await fetchDigest();
    if (!next.p.length) throw new Error("no patch folders");
    CD.set(KEY, JSON.stringify(next));
    draw(next);
  } catch (e) {
    console.warn("[cd] feed", e);
    // nothing cached and nothing fetched: drop the empty sections rather than leave holes
    if (!g?.p?.length) {
      if (feed?.parentElement) feed.parentElement.hidden = true;
      if (facts?.parentElement) facts.parentElement.hidden = true;
    }
  }
}
