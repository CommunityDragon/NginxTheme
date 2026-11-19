// What the landing blocks show, read from what the servers already publish (no server change):
//   /json/lol/        nginx's JSON autoindex of League's root: one folder per patch, mtime = when it
//                     shipped; latest/ changes whenever live does
//   /json/lol/pbe/    newest mtime inside pbe/ = the last pbe update
//   /lol/<channel>/content-metadata.json   "16.23.8399929+branch.releases-16-23.content.release"
//   /lol/status.live.txt  "2026-11-18T16:00:03Z done", written by the updater on every check
//   /json/tft/, /json/val/, /json/2xko/  the other games' export folders ("18.7.0", "13.10.00.5893614")
//   /<game>/latest/cdragon/export.json  what the exporter wrote: client pin, file counts by type
// The digest is a few KB, so it lives in localStorage (cd.feed; the patch popover reads its patch
// list). A cached copy renders at once; a stale one is refreshed in the background and re-rendered.

export interface Digest {
  /** digest format; older ones (the feed island's, six patches) are refetched */
  v: 2;
  /** fetched at */
  at: number;
  /** League's patch folders, newest first: [name, shipped at] */
  p: [string, number][];
  /** League's other root folders (not a patch, not a channel) */
  f: string[];
  /** live: latest/ changed at, version, build, branch */
  lt?: number;
  lv?: string;
  lb?: string;
  lr?: string;
  /** pbe: last change, version, build, branch */
  pt?: number;
  pv?: string;
  pb?: string;
  pr?: string;
  /** updater's last check */
  c?: number;
  /** other games: newest export folder and when it was published */
  x: {
    tft?: [string, number];
    val?: [string, number];
    "2xko"?: [string, number];
  };
}

export const KEY = "cd.feed";
export const TTL = 30 * 6e4;

const isPatch = (s: string) => /^\d+\.\d+$/.test(s);
/** version order, any number of parts: 16.23 > 16.9, 13.10.00.5893614 > 13.9.1 */
export const cmp = (a: string, b: string) => {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
};

type Entry = { name: string; type: string; mtime: string };
const json = <T>(u: string) =>
  fetch(u).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(r)));
const dirs = (u: string) =>
  json<Entry[]>(u).then((es) => es.filter((e) => e.type === "directory"));
const meta = (c: string) =>
  json<{ version?: string }>(`/lol/${c}/content-metadata.json`)
    .then(
      (j) =>
        /^(\d+\.\d+)\.(\d+)(?:\+branch\.([^.+]+))?/.exec(j.version || "") || [],
    )
    .catch(() => [] as string[]);
/** a game's export folders, newest first */
const versions = (es: Entry[]) =>
  es
    .filter((e) => /^\d+(\.\d+)+$/.test(e.name))
    .map((e) => [e.name, Date.parse(e.mtime)] as [string, number])
    .sort((a, b) => cmp(b[0], a[0]));
const newest = (g: string) =>
  dirs(`/json/${g}/`)
    .then((es) => versions(es)[0])
    .catch(() => undefined);

export function read(CD: CDGlobal): Digest | null {
  try {
    const g = JSON.parse(CD.get(KEY) || "null");
    return g?.v === 2 && g.p?.length ? g : null;
  } catch {
    return null;
  }
}

export async function fetchDigest(): Promise<Digest> {
  const [root, pbe, lm, pm, st, tft, val, xko] = await Promise.all([
    dirs("/json/lol/"),
    dirs("/json/lol/pbe/").catch(() => [] as Entry[]),
    meta("latest"),
    meta("pbe"),
    fetch("/lol/status.live.txt")
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => ""),
    newest("tft"),
    newest("val"),
    newest("2xko"),
  ]);
  const p = root
    .filter((e) => isPatch(e.name))
    .map((e) => [e.name, Date.parse(e.mtime)] as [string, number])
    .sort((a, b) => cmp(b[0], a[0]));
  const lt = Date.parse(root.find((e) => e.name === "latest")?.mtime || "");
  const pt = Math.max(0, ...pbe.map((e) => Date.parse(e.mtime) || 0));
  const c = Date.parse(st.split(/\s/)[0]);
  return {
    v: 2,
    at: Date.now(),
    p,
    f: root
      .map((e) => e.name)
      .filter((n) => !isPatch(n) && n !== "latest" && n !== "pbe"),
    lt: Math.max(lt || 0, p[0]?.[1] || 0) || undefined,
    lv: lm[1],
    lb: lm[2],
    lr: lm[3],
    pt: pt || undefined,
    pv: pm[1],
    pb: pm[2],
    pr: pm[3],
    c: c || undefined,
    x: { tft, val, "2xko": xko },
  };
}

/* ---------- a game other than League (/tft/, /val/, /2xko/): its export folders and the last export ---------- */
export interface Export {
  meta?: { pin?: string; version?: string };
  started_at?: string;
  duration?: string;
  files?: number;
  bytes?: number;
  /** files written, by extension: {".png": 123437, ...} */
  outputs?: Record<string, number>;
}
export interface Game {
  v: 1;
  at: number;
  /** export folders, newest first: [name, published at] */
  p: [string, number][];
  /** latest/ changed at */
  lt?: number;
  /** latest/'s top folders ("set_18", "shootergame", ...) */
  f: string[];
  e?: Export;
  /** pbe/, once the test client is exported too: changed at, its export */
  pt?: number;
  pe?: Export;
}
export const gkey = (g: string) => `cd.feed.${g}`;

export function readGame(CD: CDGlobal, g: string): Game | null {
  try {
    const x = JSON.parse(CD.get(gkey(g)) || "null");
    return x?.v === 1 && x.p?.length ? x : null;
  } catch {
    return null;
  }
}

export async function fetchGame(g: string): Promise<Game> {
  const [root, top, e] = await Promise.all([
    dirs(`/json/${g}/`),
    dirs(`/json/${g}/latest/`).catch(() => [] as Entry[]),
    json<Export>(`/${g}/latest/cdragon/export.json`).catch(() => undefined),
  ]);
  const lt = Date.parse(root.find((x) => x.name === "latest")?.mtime || "");
  const pd = root.find((x) => x.name === "pbe");
  const pe = pd
    ? await json<Export>(`/${g}/pbe/cdragon/export.json`).catch(() => ({}))
    : undefined;
  return {
    v: 1,
    at: Date.now(),
    p: versions(root),
    lt: lt || undefined,
    f: top.map((x) => x.name),
    e,
    pt: Date.parse(pd?.mtime || "") || undefined,
    pe,
  };
}

/** the client version and build of an export: "18.7.0" + "5964148" from TFT's pin
 *  (tft-live-windows-rls-18.7.0-5964148-…), "1.3.3" + "5920664" from 2XKO's, which dashes its
 *  version (2xko-live-windows-rls-patch-1-3-3-5920664-…), "13.10.00" + "5893614" from VALORANT's version */
export function build(e: Export | undefined, dir: string): [string, string?] {
  const pin = /-(?:patch-)?(\d+(?:[.-]\d+)+?)-(\d{5,})-/.exec(
    e?.meta?.pin || "",
  );
  if (pin) return [pin[1].replace(/-/g, "."), pin[2]];
  const v = /^(\d+(?:\.\d+)+)\.(\d{5,})$/.exec(e?.meta?.version || dir);
  return v ? [v[1], v[2]] : [e?.meta?.version || dir];
}

// "12 minutes ago", "3 hours ago", "Yesterday", then "18 Nov" ("11 Jan 2025" in another year)
export function when(ts: number, lang: string): string {
  const ago = Date.now() - ts;
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (ago < 36e5)
    return rtf.format(-Math.max(1, Math.round(ago / 6e4)), "minute");
  if (ago < 864e5) return rtf.format(-Math.round(ago / 36e5), "hour");
  if (ago < 2 * 864e5) return rtf.format(-1, "day");
  const o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (new Date(ts).getFullYear() !== new Date().getFullYear())
    o.year = "numeric";
  return new Date(ts).toLocaleDateString(lang === "en" ? "en-GB" : lang, o);
}
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
