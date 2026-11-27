// What the landing blocks show, read from what the servers already publish (no server change):
//   /json/lol/        nginx's JSON autoindex of League's root: one folder per patch, mtime = when it
//                     shipped; latest/ changes whenever live does
//   /json/lol/pbe/    newest mtime inside pbe/ = the last pbe update
//   /lol/<channel>/content-metadata.json   "16.23.8399929+branch.releases-16-23.content.release"
//   /lol/status.live.txt  "2026-11-18T16:00:03Z done", written by the updater on every check
//   /json/tft/, /json/val/, /json/2xko/, /json/lor/  the other games' export folders ("18.7.0",
//                     "13.10.00.5893614", "7.11.16")
//   /<game>/latest/cdragon/export.json  what the exporter wrote: client pin, file counts by type
//   /lol/<channel>/plugins/rcp-be-lol-game-data/global/default/v1/champion-summary.json  (home only,
//                     ~16 KB each: champions new on live and on pbe)
// The digest is a few KB, so it lives in localStorage (cd.feed; the patch popover reads its patch
// list). A cached copy renders at once; a stale one is refreshed in the background and re-rendered.

export interface Digest {
  /** digest format; older ones (2: other games without their patch lists) are refetched */
  v: 3;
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
  /** other games: the export folder latest/ serves and when it was published */
  x: {
    tft?: [string, number];
    val?: [string, number];
    "2xko"?: [string, number];
    lor?: [string, number];
  };
  /** other games: their patches and pbe/ */
  y: Partial<Record<Other, Hist>>;
  /** home only (the feed and the next-patch estimates); a digest fetched elsewhere has none */
  hm?: Home;
}

export type Other = "tft" | "val" | "2xko" | "lor";
export const OTHER = ["tft", "val", "2xko", "lor"] as const;
/** a champion: id, name, square portrait path */
export type Ch = [number, string, string];
/** the last export of a game: files, bytes, images written, how long it took, client build */
export interface Ex {
  f?: number;
  b?: number;
  i?: number;
  d?: string;
  n?: string;
}
/** a game's patches, newest first, each [patch, shipped at (its first folder's date), that folder] */
export type Pt = [string, number, string];
export interface Hist {
  /** the patches a date can be trusted for */
  h: Pt[];
  /** patches exported after a newer one (a backfill): their folders carry the export's date, not
   *  when they shipped (TFT's 18.1.0 to 18.6.0, exported in November 2026) */
  u: Pt[];
  /** pbe/, while it serves a folder that is not live: [folder, changed at] */
  pb?: [string, number];
  /** export folders */
  n: number;
  /** its landing's shape: folders drawn as tiles (the live one's major version and newer), and
   *  earlier major versions, each folded into one row */
  s?: [number, number];
}
export interface Home {
  e: Partial<Record<Other, Ex>>;
  /** League champions new on live (against the patch before) and new on pbe (against live) */
  nl: Ch[];
  np: Ch[];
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
/** a game's export folders and when latest/ and pbe/ changed (each a symlink: its folder's mtime) */
type Vs = Pick<Game, "p" | "lt" | "pt">;
const mt = (es: Entry[], n: string) =>
  Date.parse(es.find((e) => e.name === n)?.mtime || "") || undefined;
const all = (g: string): Promise<Vs> =>
  dirs(`/json/${g}/`)
    .then((es) => ({
      p: versions(es),
      lt: mt(es, "latest"),
      pt: mt(es, "pbe"),
    }))
    .catch(() => ({ p: [] }));
/** the folder latest/ serves, which need not be the newest (TFT's pbe/ export, 19.1.0, is newer than
 *  live's 18.7.0): the one named for the version its export was built from, else the one published
 *  with latest/ (same mtime), else the newest that is not pbe/'s */
export function liveDir(o: Vs, e?: Export): [string, number] | undefined {
  const v = e && build(e, "")[0];
  return (
    (v && o.p.find(([n]) => build(undefined, n)[0] === v)) ||
    o.p.find(([, ts]) => ts === o.lt) ||
    o.p.find(([, ts]) => ts !== o.pt) ||
    o.p[0]
  );
}
/** the patch a folder is a build of: "13.10.00.5893614" of 13.10, "18.7.0" of 18.7, "7.11.16" of
 *  7.11; 2XKO names a patch with all three numbers (its pin says rls-patch-1-3-3) */
export const patchOf = (k: string, v: string) =>
  (k === "2xko" ? /^\d+\.\d+\.\d+/ : /^\d+\.\d+/).exec(v)?.[0] || v;
/** one entry per patch, at its first build; pbe/'s folder only once it is live too (a test build is
 *  not a patch yet). Going down the versions the dates must go back in time: a folder newer than a
 *  later patch's was exported after it (a backfill), so its date is not when it shipped */
function hist(k: Other, o: Vs, lv?: string): Hist {
  const one = new Map<string, Pt>();
  let pb: Hist["pb"];
  for (const [v, ts] of o.p) {
    if (o.pt && ts === o.pt && v !== lv) {
      pb ??= [v, ts];
      continue;
    }
    const p = patchOf(k, v);
    const c = one.get(p);
    if (!c || ts < c[1]) one.set(p, [p, ts, v]);
  }
  const h: Pt[] = [];
  const u: Pt[] = [];
  let lo = Number.POSITIVE_INFINITY;
  for (const x of [...one.values()].sort((a, b) => cmp(b[0], a[0])))
    if (x[1] <= lo) {
      h.push(x);
      lo = x[1];
    } else u.push(x);
  const cur = +(lv || o.p[0][0]).split(".")[0];
  const old = new Set(
    o.p.map(([v]) => +v.split(".")[0]).filter((m) => m < cur),
  );
  return {
    h,
    u,
    pb,
    n: o.p.length,
    s: [
      o.p.length - o.p.filter(([v]) => +v.split(".")[0] < cur).length,
      old.size,
    ],
  };
}
const hists = (vs: Record<Other, Vs>, x: Digest["x"]) => {
  const y: Digest["y"] = {};
  for (const k of OTHER) if (vs[k].p.length) y[k] = hist(k, vs[k], x[k]?.[0]);
  return y;
};
const GD = "plugins/rcp-be-lol-game-data/global/default";
type Champ = { id: number; name: string; squarePortraitPath: string };
const champs = (c?: string) =>
  c
    ? json<Champ[]>(`/lol/${c}/${GD}/v1/champion-summary.json`).catch(
        () => [] as Champ[],
      )
    : Promise.resolve([] as Champ[]);
/** in a but not in b; nothing when either list is missing */
const added = (a: Champ[], b: Champ[]): Ch[] => {
  if (!a.length || !b.length) return [];
  const k = new Set(b.map((c) => c.id));
  return (
    a
      // ids past 10000 are mode variants of existing champions ("Jade_Urgot"): not new champions
      .filter((c) => c.id > 0 && c.id < 1e4 && !k.has(c.id))
      .slice(0, 12)
      .map((c) => [c.id, c.name, c.squarePortraitPath])
  );
};
/** the home data, and each game's live folder settled by its export's version */
async function home(
  p: [string, number][],
  vs: Record<Other, Vs>,
): Promise<[Home, Digest["x"], Digest["y"]]> {
  const [cl, cp, cb, ...es] = await Promise.all([
    champs("latest"),
    champs(p[1]?.[0]),
    champs("pbe"),
    ...OTHER.map((k) =>
      vs[k].p.length
        ? json<Export>(`/${k}/latest/cdragon/export.json`).catch(
            () => undefined,
          )
        : Promise.resolve(undefined),
    ),
  ]);
  const e: Home["e"] = {};
  const lx: Digest["x"] = {};
  OTHER.forEach((k, i) => {
    const x = es[i];
    const lv = liveDir(vs[k], x);
    lx[k] = lv;
    if (x && lv)
      e[k] = {
        f: x.files,
        b: x.bytes,
        i: x.outputs?.[".png"],
        d: x.duration,
        n: build(x, lv[0])[1],
      };
  });
  return [{ e, nl: added(cl, cp), np: added(cb, cl) }, lx, hists(vs, lx)];
}

export function read(CD: CDGlobal): Digest | null {
  try {
    const g = JSON.parse(CD.get(KEY) || "null");
    return g?.v === 3 && g.p?.length ? g : null;
  } catch {
    return null;
  }
}

/** on home, `early` gets the digest without its home data as soon as the folder lists are in, so
 *  the feed can render while the champion lists and exports (the slow part) still load */
export async function fetchDigest(
  onHome = false,
  early?: (g: Digest) => void,
): Promise<Digest> {
  const [root, pbe, lm, pm, st, tft, val, xko, lor] = await Promise.all([
    dirs("/json/lol/"),
    dirs("/json/lol/pbe/").catch(() => [] as Entry[]),
    meta("latest"),
    meta("pbe"),
    fetch("/lol/status.live.txt")
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => ""),
    all("tft"),
    all("val"),
    all("2xko"),
    all("lor"),
  ]);
  const p = root
    .filter((e) => isPatch(e.name))
    .map((e) => [e.name, Date.parse(e.mtime)] as [string, number])
    .sort((a, b) => cmp(b[0], a[0]));
  const lt = Date.parse(root.find((e) => e.name === "latest")?.mtime || "");
  const pt = Math.max(0, ...pbe.map((e) => Date.parse(e.mtime) || 0));
  const c = Date.parse(st.split(/\s/)[0]);
  const vs = { tft, val, "2xko": xko, lor };
  const x: Digest["x"] = {
    tft: liveDir(tft),
    val: liveDir(val),
    "2xko": liveDir(xko),
    lor: liveDir(lor),
  };
  const g: Digest = {
    v: 3,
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
    x,
    y: hists(vs, x),
  };
  if (!onHome) return g;
  early?.(g);
  const [hm, lx, y] = await home(p, vs);
  return { ...g, x: lx, y, hm };
}

/* ---------- a game other than League (/tft/, /val/, /2xko/, /lor/): its export folders and the last export ---------- */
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
  /** latest/'s top folders ("set_18", ...), fetched for TFT only */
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
    // only TFT reads latest/'s folders (its set_N); LoR's latest/ alone lists ~400 KB of loose files
    g === "tft"
      ? dirs(`/json/${g}/latest/`).catch(() => [] as Entry[])
      : ([] as Entry[]),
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
 *  version (2xko-live-windows-rls-patch-1-3-3-5920664-…), "13.10.00" + "5893614" from VALORANT's version;
 *  LoR's pin (lor-live-windows-AFA47ECCE73C3171) and export carry no version: the folder's name ("7.11.16") */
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
  // en-GB's September is "Sept", one letter longer than every other month
  return new Date(ts)
    .toLocaleDateString(lang === "en" ? "en-GB" : lang, o)
    .replace(/\bSept\b(?!\.)/, "Sep");
}
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
