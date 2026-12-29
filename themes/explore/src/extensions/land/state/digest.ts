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
//   /json/<game>/       one per exported version ("18.7", "13.10.00.5893614", "7.11.16")
//   /<game>/latest/cdragon/export.json  what the exporter wrote: client pin, file counts by type
// The digest is a few KB, so it lives in localStorage (stored-digest.ts). A cached copy renders at
// once; a stale one is refreshed in the background and re-rendered.
import { MAIN, OTHER } from "virtual:cd-games-land";
import { serviceUrl } from "../../../lib/service-url";
import { type GameFolders, liveDir } from "./game";
import { fetchHomeData } from "./home-data";
import { compareVersions, type Entry, fetchJson, listFolders, versionFolders } from "./listing";
import { patchHistories } from "./patch-history";

/** what the landing blocks show (stored-digest.ts keeps it in localStorage) */
export interface Digest {
  fetchedAt: number;
  /** the main game's patch folders, newest first */
  patches: Folder[];
  /** its other root folders (not a patch, not a channel) */
  otherFolders: string[];
  live: Channel;
  pbe: Channel;
  /** the updater's last check */
  checkedAt?: number;
  /** other games: the export folder latest/ serves and when it was published */
  liveFolders: Partial<Record<string, Folder>>;
  /** other games: their patches and pbe/ */
  histories: Partial<Record<string, PatchHistory>>;
  /** home only (the feed and the next-patch estimates); a digest fetched elsewhere has none */
  home?: HomeData;
}

/** a folder and its date */
export type Folder = [name: string, time: number];

/** one of the main game's channels: latest/ (live) or pbe/ */
export interface Channel {
  /** its folder last changed at */
  changedAt?: number;
  version?: string;
  build?: string;
  branch?: string;
}

/** a champion of the main game */
export interface Champion {
  id: number;
  name: string;
  /** its square portrait's path in the game data */
  portrait: string;
}

/** the last export of a game (the names of a manifest's version.ghostExport) */
export interface ExportStats {
  files?: number;
  bytes?: number;
  /** images written */
  images?: number;
  /** how long it took: "21m53s" */
  took?: string;
  /** the client build */
  build?: string;
}

/** a patch, dated by its first folder */
export type PatchEntry = [patch: string, shippedAt: number, folder: string];

/** another game's patch list, as home and its landing read it */
export interface PatchHistory {
  /** the patches a date can be trusted for, newest first */
  dated: PatchEntry[];
  /** patches exported after a newer one: their folders carry the export's date, not when they
   *  shipped (TFT's 18.1.0 to 18.6.0, exported in November 2026) */
  backfilled: PatchEntry[];
  /** pbe/, while it serves a folder that is not live */
  pbeFolder?: Folder;
  folderCount: number;
  /** its landing's shape: folders drawn as tiles (the live one's major version and newer), and
   *  earlier major versions, each folded into one row */
  shape?: [tiles: number, foldedRows: number];
}

/** home's own part of the digest */
export interface HomeData {
  /** every other game's last export */
  exports: Partial<Record<string, ExportStats>>;
  /** the main game's champions new on live (against the patch before) */
  newOnLive: Champion[];
  /** and new on pbe (against live) */
  newOnPbe: Champion[];
}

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
  listFolders(serviceUrl("json", `/${game}/`))
    .then((entries) => ({
      p: versionFolders(entries),
      lt: folderTime(entries, "latest"),
      pt: folderTime(entries, "pbe"),
    }))
    .catch(() => ({ p: [] }));

/** on home, `early` gets the digest without its home data as soon as the folder lists are in, so
 *  the feed can render while the champion lists and exports (the slow part) still load */
export async function fetchDigest(
  onHome = false,
  early?: (digest: Digest) => void,
): Promise<Digest> {
  const [root, pbe, liveVersion, pbeVersion, status, ...others] = await Promise.all([
    listFolders(serviceUrl("json", `/${MAIN}/`)),
    listFolders(serviceUrl("json", `/${MAIN}/pbe/`)).catch(() => [] as Entry[]),
    channelVersion("latest"),
    channelVersion("pbe"),
    fetch(`/${MAIN}/status.live.txt`)
      .then((response) => (response.ok ? response.text() : ""))
      .catch(() => ""),
    ...OTHER.map(gameFolders),
  ]);

  const patches = mainPatches(root);
  const folders: Record<string, GameFolders> = {};
  const liveFolders: Digest["liveFolders"] = {};
  OTHER.forEach((game, i) => {
    folders[game] = others[i];
    liveFolders[game] = liveDir(others[i]);
  });
  const digest: Digest = {
    fetchedAt: Date.now(),
    patches,
    otherFolders: otherFolderNames(root),
    live: channelOf(liveChangedAt(root, patches), liveVersion),
    pbe: channelOf(pbeChangedAt(pbe), pbeVersion),
    checkedAt: Date.parse(status.split(/\s/)[0]) || undefined,
    liveFolders,
    histories: patchHistories(folders, liveFolders),
  };
  if (!onHome) {
    return digest;
  }

  early?.(digest);
  const [home, settledLive, histories] = await fetchHomeData(patches, folders);
  return { ...digest, liveFolders: settledLive, histories, home };
}

/** the main game's patch folders, newest first, each with its folder's date */
function mainPatches(root: Entry[]) {
  return root
    .filter((entry) => isPatch(entry.name))
    .map((entry): Folder => [entry.name, Date.parse(entry.mtime)])
    .sort((a, b) => compareVersions(b[0], a[0]));
}

/** the main game's folders that are neither a patch nor latest/ or pbe/ */
function otherFolderNames(root: Entry[]) {
  return root
    .map((entry) => entry.name)
    .filter((name) => !isPatch(name) && name !== "latest" && name !== "pbe");
}

/** when live changed: latest/'s date, or the newest patch's when that is later */
function liveChangedAt(root: Entry[], patches: Folder[]) {
  const liveChanged = Date.parse(root.find((entry) => entry.name === "latest")?.mtime || "");
  return Math.max(liveChanged || 0, patches[0]?.[1] || 0) || undefined;
}

/** a channel: when it changed, and the version, build and branch in its content metadata */
function channelOf(changedAt: number | undefined, version: string[]): Channel {
  return { changedAt, version: version[1], build: version[2], branch: version[3] };
}

/** when pbe changed: its newest folder's date */
function pbeChangedAt(pbe: Entry[]) {
  return Math.max(0, ...pbe.map((entry) => Date.parse(entry.mtime) || 0)) || undefined;
}
