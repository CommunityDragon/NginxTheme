// What the server wrote down (Server repo, changes/), under /changes/lol/ and /changes/tft/.
import { askService, ServiceError } from "../../../lib/service";

/** a name or a description: English always, Chinese where it differs */
export interface Text {
  en?: string;
  zh?: string;
}

/** something an item is made of, or that is new */
export interface Thing {
  id: number;
  /** its name in the files, for TFT, which has no ids */
  key?: string;
  name: Text;
  /** below the patch's folder */
  picture?: string;
  /** whose skin it is: "Yorick" */
  champion?: string;
  rarity?: string;
  /** how many look the same, or how many new chromas the skin has */
  count?: number;
  /** of a TFT champion, in gold */
  cost?: number;
}

export type Value = number[] | Text | Thing[] | null;

/** one number or text; null where there was none */
export interface Change {
  /** "cooldown", "stat.armor", "value.BaseDamage", "ratio.TotalDamage.ap", "recipe", "text" */
  what: string;
  /** a game mode with numbers of its own */
  mode?: string;
  /** the stat it is multiplied with: "bonus ad" */
  by?: string;
  percent?: boolean;
  /** what several numbers are for: a TFT champion's stars, or how many champions of a trait there are */
  per?: "star" | "units";
  /** those counts: 2, 4 and 6 */
  units?: number[];
  from: Value;
  to: Value;
}

/** an ability, the base stats, or all of an item */
export interface Part {
  /** base, attack, P, Q, W, E or R; TFT has base and ability */
  slot?: string;
  name?: Text;
  picture?: string;
  changes: Change[];
}

export interface Entry {
  id?: number;
  /** copies for other modes, with the same changes */
  ids?: number[];
  /** its name in the files: "MonkeyKing" */
  key?: string;
  name: Text;
  picture?: string;
  parts: Part[];
}

export interface FileCounts {
  added: number;
  changed: number;
  moved: number;
  removed: number;
}

export interface PatchChanges {
  patch: string;
  /** the patch, or the build, it is compared with */
  previous: string;
  /** only for one build of the test server */
  build?: string;
  version?: string;
  files?: FileCounts;
  new: { kind: string; list: Thing[]; gone?: number }[];
  numbers: { kind: string; entries: Entry[] }[];
}

/** a patch in the list of all patches */
export interface PatchInfo {
  patch: string;
  changed?: Record<string, number>;
  new?: Record<string, number>;
  files?: FileCounts;
}

/** a build of the test server in the list of its builds */
export interface BuildInfo extends Omit<PatchInfo, "patch"> {
  /** its day, 2026-12-18, or 2026-12-18-2 for the second one of that day */
  build: string;
}

/** what one patch did to a champion */
export interface Moment {
  patch: string;
  parts: Part[];
}

/** a TFT champion, of any set we have */
export interface TftChampion {
  key: string;
  name: Text;
  picture: string;
  /** the version its picture is in */
  patch: string;
  set: number;
  cost: number;
}

/** every patch of a game ("lol", "tft"), the test server first, then the newest */
export const patchList = (game: string, signal: AbortSignal) =>
  askService<PatchInfo[]>(`/changes/${game}/index.json`, signal);

const NOT_FOUND = 404;

/** the builds of the test server, newest first; none when nobody has seen two yet */
export const buildList = (game: string, signal: AbortSignal) =>
  askService<BuildInfo[]>(`/changes/${game}/builds/index.json`, signal).catch((error) => {
    if (error instanceof ServiceError && error.status === NOT_FOUND) {
      return [];
    }
    throw error;
  });

/** where the changes of a patch or a build are: "lol/16.24", "lol/builds/2026-12-18" */
export const changesFolder = (game: string, patch: string, build = "") =>
  build ? `${game}/builds/${build}` : `${game}/${patch}`;

/** what a patch changed; `folder` is its changesFolder */
export const patchChanges = (folder: string, signal: AbortSignal) =>
  askService<PatchChanges>(`/changes/${folder}.json`, signal);

/** all patches that changed a champion, newest first */
export const championHistory = (game: string, champion: string, signal: AbortSignal) =>
  askService<Moment[]>(`/changes/${game}/history/champions/${champion}.json`, signal);

export const tftChampions = (signal: AbortSignal) =>
  askService<TftChampion[]>("/changes/tft/champions.json", signal);

/** the list of changed files, as text (state/file-tree.ts reads it) */
export async function changedFiles(folder: string, signal: AbortSignal) {
  const response = await fetch(`/changes/${folder}.files.txt`, { signal });
  if (!response.ok) {
    throw new Error(`files: ${response.status}`);
  }
  return await response.text();
}
