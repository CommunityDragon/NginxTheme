// What the landing blocks show, read from what the servers already publish (no server change). The
// main game's (League's) root is its patches, read as League's updater and client lay them out:
//   /json/<main>/       nginx's JSON autoindex of its root: one folder per patch, mtime = when it
//                       shipped; latest/ changes whenever live does
//   /json/<main>/pbe/   newest mtime inside pbe/ = the last pbe update
//   /<main>/<channel>/content-metadata.json   "16.23.8399929+branch.releases-16-23.content.release"
//   /<main>/status.live.txt  "2026-11-18T16:00:03Z done", written by the updater on every check
//   /<main>/<channel>/plugins/rcp-be-lol-game-data/global/default/v1/champion-summary.json  (home
//                       only, ~16 KB each: champions new on live and on pbe)
// Every other game's (virtual:cd-games-land OTHER) is its export folders:
//   /json/<game>/       one per exported version ("18.7.0", "13.10.00.5893614", "7.11.16")
//   /<game>/latest/cdragon/export.json  what the exporter wrote: client pin, file counts by type
// The digest is a few KB, so it lives in localStorage (cd.feed; the patch popover reads its patch
// list). A cached copy renders at once; a stale one is refreshed in the background and re-rendered.
import { MAIN, OTHER } from "virtual:cd-games-land";
import { liveDir, type Vs } from "./game";
import { home } from "./home-data";
import { hists } from "./patch-history";
import { cmp, dirs, type Entry, json, versions } from "./util";

export interface Digest {
  /** digest format; older ones (2: other games without their patch lists) are refetched */
  v: 3;
  /** fetched at */
  at: number;
  /** the main game's patch folders, newest first: [name, shipped at] */
  p: [string, number][];
  /** its other root folders (not a patch, not a channel) */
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
  x: Partial<Record<string, [string, number]>>;
  /** other games: their patches and pbe/ */
  y: Partial<Record<string, Hist>>;
  /** home only (the feed and the next-patch estimates); a digest fetched elsewhere has none */
  hm?: HomeData;
}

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
export interface HomeData {
  e: Partial<Record<string, Ex>>;
  /** the main game's champions new on live (against the patch before) and new on pbe (against live) */
  nl: Ch[];
  np: Ch[];
}

export const KEY = "cd.feed";
export const TTL = 30 * 6e4;

const isPatch = (s: string) => /^\d+\.\d+$/.test(s);
const meta = (c: string) =>
  json<{ version?: string }>(`/${MAIN}/${c}/content-metadata.json`)
    .then((j) => /^(\d+\.\d+)\.(\d+)(?:\+branch\.([^.+]+))?/.exec(j.version || "") || [])
    .catch(() => [] as string[]);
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
export function read(CD: CDGlobal): Digest | null {
  try {
    const g = JSON.parse(CD.getStored(KEY) || "null");
    return g?.v === 3 && g.p?.length ? g : null;
  } catch {
    return null;
  }
}

/** on home, `early` gets the digest without its home data as soon as the folder lists are in, so
 *  the feed can render while the champion lists and exports (the slow part) still load */
export async function fetchDigest(onHome = false, early?: (g: Digest) => void): Promise<Digest> {
  const [root, pbe, lm, pm, st, ...os] = await Promise.all([
    dirs(`/json/${MAIN}/`),
    dirs(`/json/${MAIN}/pbe/`).catch(() => [] as Entry[]),
    meta("latest"),
    meta("pbe"),
    fetch(`/${MAIN}/status.live.txt`)
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => ""),
    ...OTHER.map(all),
  ]);
  const p = root
    .filter((e) => isPatch(e.name))
    .map((e) => [e.name, Date.parse(e.mtime)] as [string, number])
    .sort((a, b) => cmp(b[0], a[0]));
  const lt = Date.parse(root.find((e) => e.name === "latest")?.mtime || "");
  const pt = Math.max(0, ...pbe.map((e) => Date.parse(e.mtime) || 0));
  const c = Date.parse(st.split(/\s/)[0]);
  const vs: Record<string, Vs> = {};
  const x: Digest["x"] = {};
  OTHER.forEach((k, i) => {
    vs[k] = os[i];
    x[k] = liveDir(os[i]);
  });
  const g: Digest = {
    v: 3,
    at: Date.now(),
    p,
    f: root.map((e) => e.name).filter((n) => !isPatch(n) && n !== "latest" && n !== "pbe"),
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
