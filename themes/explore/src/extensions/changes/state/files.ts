// What the server wrote down (Server repo, changes/), under /changes/lol/.
import { askService } from "../../../lib/service";

/** a name or a description: English always, Chinese where it differs */
export interface Text {
  en?: string;
  zh?: string;
}

/** something an item is made of, or that is new */
export interface Thing {
  id: number;
  name: Text;
  /** below the patch's folder */
  picture?: string;
  /** whose skin it is: "Yorick" */
  champion?: string;
  rarity?: string;
  /** how many look the same, or how many new chromas the skin has */
  count?: number;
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
  from: Value;
  to: Value;
}

/** an ability, the base stats, or all of an item */
export interface Part {
  /** base, attack, P, Q, W, E or R */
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
  previous: string;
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

/** what one patch did to a champion */
export interface Moment {
  patch: string;
  parts: Part[];
}

const ROOT = "/changes/lol/";

/** every patch, the test server first, then the newest */
export const patchList = (signal: AbortSignal) =>
  askService<PatchInfo[]>(`${ROOT}index.json`, signal);

export const patchChanges = (patch: string, signal: AbortSignal) =>
  askService<PatchChanges>(`${ROOT}${patch}.json`, signal);

/** all patches that changed a champion, newest first */
export const championHistory = (champion: string, signal: AbortSignal) =>
  askService<Moment[]>(`${ROOT}history/champions/${champion}.json`, signal);

/** the list of changed files, as text (state/file-tree.ts reads it) */
export async function changedFiles(patch: string, signal: AbortSignal) {
  const response = await fetch(`${ROOT}${patch}.files.txt`, { signal });
  if (!response.ok) {
    throw new Error(`files: ${response.status}`);
  }
  return await response.text();
}
