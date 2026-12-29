// The root of a game other than the main one (/tft/, /val/, ...): its export folders and the last
// export, cached per game (cd.feed.<game>)
import GAMES from "virtual:cd-games-land";
import { serviceUrl } from "../../../lib/service-url";
import { type Entry, fetchJson, listFolders, versionFolders } from "./listing";

/** a game's export.json: what the exporter wrote */
export interface Export {
  meta?: { pin?: string; version?: string };
  started_at?: string;
  duration?: string;
  files?: number;
  bytes?: number;
  /** files written, by extension: {".png": 123437, ...} */
  outputs?: Record<string, number>;
}

/** another game's root, cached in localStorage cd.feed.<game> (its field names are the stored
 *  format) */
export interface Game {
  /** the format */
  v: 1;
  /** fetched at */
  at: number;
  /** export folders, newest first: [name, published at] */
  p: [string, number][];
  /** latest/ changed at */
  lt?: number;
  /** latest/'s top folders ("set_18", ...), fetched only for a game whose popular files use
   *  {set} */
  f: string[];
  /** latest/'s export */
  e?: Export;
  /** pbe/, once the test client is exported too: changed at, its export */
  pt?: number;
  pe?: Export;
}

/** a game's export folders and when latest/ and pbe/ changed (each a symlink: its folder's
 *  mtime) */
export type GameFolders = Pick<Game, "p" | "lt" | "pt">;
/** a game's localStorage key */
export const gameKey = (game: string) => `cd.feed.${game}`;
/** popular files, grouped: [path, label when the file name alone is ambiguous: a land.c.* caption,
 *  or a shorter path] */
export type Groups = [string, ([string] | [string, string])[]][];

/** its popular files use {set} (shared/games/types.ts Game popular): only those need latest/'s
 *  folders */
export const usesSets = (game: string) =>
  GAMES[game].popular[0]?.[1].some(([path]) => path.includes("{set}")) === true;

/** the cached game, if it is in the current format */
export function readGame(CD: CDGlobal, game: string): Game | null {
  try {
    const cached = JSON.parse(CD.getStored(gameKey(game)) || "null");
    return cached?.v === 1 && cached.p?.length ? cached : null;
  } catch {
    return null;
  }
}

/** the game's folders and its latest/ and pbe/ exports, fresh */
export async function fetchGame(game: string): Promise<Game> {
  const [root, top, latestExport] = await Promise.all([
    listFolders(serviceUrl("json", `/${game}/`)),
    // latest/'s folders only for its set_N: LoR's latest/ alone lists ~400 KB of loose files
    usesSets(game)
      ? listFolders(serviceUrl("json", `/${game}/latest/`)).catch(() => [] as Entry[])
      : ([] as Entry[]),
    fetchJson<Export>(`/${game}/latest/cdragon/export.json`).catch(() => undefined),
  ]);

  const liveChanged = Date.parse(root.find((entry) => entry.name === "latest")?.mtime || "");
  const pbeFolder = root.find((entry) => entry.name === "pbe");
  const pbeExport = pbeFolder
    ? await fetchJson<Export>(`/${game}/pbe/cdragon/export.json`).catch(() => ({}))
    : undefined;

  return {
    v: 1,
    at: Date.now(),
    p: versionFolders(root),
    lt: liveChanged || undefined,
    f: top.map((entry) => entry.name),
    e: latestExport,
    pt: Date.parse(pbeFolder?.mtime || "") || undefined,
    pe: pbeExport,
  };
}

/** the folder latest/ serves, which need not be the newest (TFT's pbe/ export, 19.1, is newer than
 *  live's 18.7): the one named for the version its export was built from, else the one published
 *  with latest/ (same mtime), else the newest that is not pbe/'s */
export function liveDir(folders: GameFolders, exported?: Export): [string, number] | undefined {
  const version = exported && build(exported, "")[0];
  return (
    (version && folders.p.find(([name]) => build(undefined, name)[0] === version)) ||
    folders.p.find(([, time]) => time === folders.lt) ||
    folders.p.find(([, time]) => time !== folders.pt) ||
    folders.p[0]
  );
}

/** the last number of a build of a patch as it shipped, which its folder leaves out: 19.1.0 is 19.1 */
const PATCH_ZERO = /^(\d+\.\d+)\.0$/;

/** the client version and build of an export: "18.7" + "5964148" from TFT's pin
 *  (tft-live-windows-rls-18.7.0-5964148-…), "1.3.3" + "5920664" from 2XKO's, which dashes its
 *  version (2xko-live-windows-rls-patch-1-3-3-5920664-…), "13.10.00" + "5893614" from VALORANT's
 *  version; LoR's pin (lor-live-windows-AFA47ECCE73C3171) and export carry no version: the folder's
 *  name ("7.11.16") */
export function build(exported: Export | undefined, folder: string): [string, string?] {
  const pinMatch = /-(?:patch-)?(\d+(?:[.-]\d+)+?)-(\d{5,})-/.exec(exported?.meta?.pin || "");
  if (pinMatch) {
    return [pinMatch[1].replace(/-/g, ".").replace(PATCH_ZERO, "$1"), pinMatch[2]];
  }
  const match = /^(\d+(?:\.\d+)+)\.(\d{5,})$/.exec(exported?.meta?.version || folder);
  return match
    ? [match[1], match[2]]
    : [(exported?.meta?.version || folder).replace(PATCH_ZERO, "$1")];
}
