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
import { type GameFolders, liveDir } from "./game";
import { fetchHomeData } from "./home-data";
import { compareVersions, type Entry, fetchJson, listFolders, versionFolders } from "./listing";
import { patchHistories } from "./patch-history";

/** what the landing blocks show, cached in localStorage cd.feed (its field names are the stored
 *  format) */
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
  y: Partial<Record<string, PatchHistory>>;
  /** home only (the feed and the next-patch estimates); a digest fetched elsewhere has none */
  hm?: HomeData;
}

/** a champion: id, name, square portrait path */
export type Champion = [number, string, string];
/** the last export of a game: files, bytes, images written, how long it took, client build */
export interface ExportStats {
  f?: number;
  b?: number;
  i?: number;
  d?: string;
  n?: string;
}
/** a game's patches, newest first, each [patch, shipped at (its first folder's date), that
 *  folder] */
export type PatchEntry = [string, number, string];
/** another game's patch list, as home and its landing read it */
export interface PatchHistory {
  /** the patches a date can be trusted for */
  h: PatchEntry[];
  /** patches exported after a newer one (a backfill): their folders carry the export's date, not
   *  when they shipped (TFT's 18.1.0 to 18.6.0, exported in November 2026) */
  u: PatchEntry[];
  /** pbe/, while it serves a folder that is not live: [folder, changed at] */
  pb?: [string, number];
  /** export folders */
  n: number;
  /** its landing's shape: folders drawn as tiles (the live one's major version and newer), and
   *  earlier major versions, each folded into one row */
  s?: [number, number];
}
/** home's own part of the digest */
export interface HomeData {
  /** every other game's last export */
  e: Partial<Record<string, ExportStats>>;
  /** the main game's champions new on live (against the patch before) and new on pbe (against
   *  live) */
  nl: Champion[];
  np: Champion[];
}

/** the digest's localStorage key */
export const STORAGE_KEY = "cd.feed";
/** a cached digest older than this is refreshed (30 minutes) */
export const MAX_AGE_MS = 30 * 6e4;

const isPatch = (name: string) => /^\d+\.\d+$/.test(name);
const channelVersion = (channel: string) =>
  fetchJson<{ version?: string }>(`/${MAIN}/${channel}/content-metadata.json`)
    .then(
      (metadata) => /^(\d+\.\d+)\.(\d+)(?:\+branch\.([^.+]+))?/.exec(metadata.version || "") || [],
    )
    .catch(() => [] as string[]);
const folderTime = (entries: Entry[], name: string) =>
  Date.parse(entries.find((entry) => entry.name === name)?.mtime || "") || undefined;
const gameFolders = (game: string): Promise<GameFolders> =>
  listFolders(`/json/${game}/`)
    .then((entries) => ({
      p: versionFolders(entries),
      lt: folderTime(entries, "latest"),
      pt: folderTime(entries, "pbe"),
    }))
    .catch(() => ({ p: [] }));
/** the cached digest, if it is in the current format */
export function readDigest(CD: CDGlobal): Digest | null {
  try {
    const cached = JSON.parse(CD.getStored(STORAGE_KEY) || "null");
    return cached?.v === 3 && cached.p?.length ? cached : null;
  } catch {
    return null;
  }
}

/** on home, `early` gets the digest without its home data as soon as the folder lists are in, so
 *  the feed can render while the champion lists and exports (the slow part) still load */
export async function fetchDigest(
  onHome = false,
  early?: (digest: Digest) => void,
): Promise<Digest> {
  const [root, pbe, liveVersion, pbeVersion, status, ...others] = await Promise.all([
    listFolders(`/json/${MAIN}/`),
    listFolders(`/json/${MAIN}/pbe/`).catch(() => [] as Entry[]),
    channelVersion("latest"),
    channelVersion("pbe"),
    fetch(`/${MAIN}/status.live.txt`)
      .then((response) => (response.ok ? response.text() : ""))
      .catch(() => ""),
    ...OTHER.map(gameFolders),
  ]);
  const patches = root
    .filter((entry) => isPatch(entry.name))
    .map((entry) => [entry.name, Date.parse(entry.mtime)] as [string, number])
    .sort((a, b) => compareVersions(b[0], a[0]));
  const liveChanged = Date.parse(root.find((entry) => entry.name === "latest")?.mtime || "");
  const pbeChanged = Math.max(0, ...pbe.map((entry) => Date.parse(entry.mtime) || 0));
  const checkedAt = Date.parse(status.split(/\s/)[0]);
  const folders: Record<string, GameFolders> = {};
  const liveFolders: Digest["x"] = {};
  OTHER.forEach((game, i) => {
    folders[game] = others[i];
    liveFolders[game] = liveDir(others[i]);
  });
  const digest: Digest = {
    v: 3,
    at: Date.now(),
    p: patches,
    f: root
      .map((entry) => entry.name)
      .filter((name) => !isPatch(name) && name !== "latest" && name !== "pbe"),
    lt: Math.max(liveChanged || 0, patches[0]?.[1] || 0) || undefined,
    lv: liveVersion[1],
    lb: liveVersion[2],
    lr: liveVersion[3],
    pt: pbeChanged || undefined,
    pv: pbeVersion[1],
    pb: pbeVersion[2],
    pr: pbeVersion[3],
    c: checkedAt || undefined,
    x: liveFolders,
    y: patchHistories(folders, liveFolders),
  };
  if (!onHome) return digest;
  early?.(digest);
  const [homeData, settledLive, histories] = await fetchHomeData(patches, folders);
  return { ...digest, x: settledLive, y: histories, hm: homeData };
}
