// What the server wrote down (Server repo, changes/), under /changes/lol/, /changes/tft/ and so on.
import { fetchWatched } from "../../../lib/fetch-watched.ts";
import { askService, ServiceError } from "../../../lib/service.ts";
import type { TextsFile } from "./texts";

/** a name or a description: English always, Chinese where it differs */
export interface Text {
  en?: string;
  zh?: string;
  /** the name in the page's language, when the game has one (state/own-names.ts) */
  own?: string;
}

/** something an item is made of, or that is new */
export interface Thing {
  id: number;
  /** its name in the files, for all games but League, which has ids */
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
  /** the modes an augment is in: "KIWI" */
  modes?: string[];
  /** whose it is: the fighter of a taunt, the weapon of a skin */
  about?: Text;
  /** the version its picture is in, when that is another one */
  pictureOf?: string;
}

export type Value = number[] | Text | Thing[] | null;

/** one number or text; null where there was none */
export interface Change {
  /** "cooldown", "stat.armor", "value.BaseDamage", "ratio.TotalDamage.ap", "recipe", "text"; the rules of
   *  a TFT match have "odds.shop.level 8", "sells.2" for two stars and "rounds.3" for a stage */
  what: string;
  /** a game mode with numbers of its own */
  mode?: string;
  /** the stat it is multiplied with: "bonus ad" */
  by?: string;
  percent?: boolean;
  /** the numbers of a VALORANT match, which come with a name and a unit of their own ("seconds") */
  name?: Text;
  unit?: string;
  /** the metres at which a bullet does that damage; the last ones have no end */
  distance?: [number, number | null];
  /** what several numbers are for: a TFT champion's stars, how many champions of a trait there are, or a
   *  hit on the head, the body and the legs */
  per?: "star" | "units" | "hit";
  /** those counts: 2, 4 and 6 */
  units?: number[];
  from: Value;
  to: Value;
}

/** an ability, the base stats, or all of an item */
export interface Part {
  /** base, attack, P, Q, W, E or R; TFT has base and ability, VALORANT C, Q, E, X, passive, primary and secondary,
   *  Runeterra "star 4" and "level 12", 2XKO augment */
  slot?: string;
  name?: Text;
  picture?: string;
  /** finds its name in other languages */
  key?: string;
  /** an ability, a move or a star that is new or gone */
  fate?: "added" | "removed";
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
  /** see Thing */
  modes?: string[];
  about?: Text;
  pictureOf?: string;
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
  /** `removed` are the things that are gone, of the games that have them listed */
  new: { kind: string; list: Thing[]; gone?: number; removed?: Thing[] }[];
  numbers: { kind: string; entries: Entry[] }[];
}

/** the names and sentences of a patch in one language; the keys begin with the place of a thing:
 *  "items/3153", "champions/ahri/Q", "skins/103085" for a new one, "skins/prime/about" for whose it is */
export interface Words {
  names: Record<string, string>;
  /** what the changes called "text" were and are, others have their name behind the key
   *  ("cards/01io012/levelUp"); a side is not there when it is new or gone */
  texts?: Record<string, { from?: string; to?: string }>;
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

/** what one patch did to a champion, an item, an agent … */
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

/** all patches that changed a thing ("champions/ahri", "items/3153"), newest first */
export const thingHistory = (game: string, place: string, signal: AbortSignal) =>
  askService<Moment[]>(`/changes/${game}/history/${place}.json`, signal);

/** where the history of an entry is: "items/3153", "agents/rift" */
export const placeOf = (kind: string, { key, id }: Pick<Entry, "key" | "id">) =>
  `${kind}/${(key || String(id ?? "")).toLowerCase().replaceAll("/", "_")}`;

export const wordsOfPatch = (game: string, patch: string, locale: string, signal: AbortSignal) =>
  askService<Words>(`/changes/${game}/words/${patch}/${locale}.json`, signal);

/** the words for a thing's history, by patch */
export const wordsOfHistory = (game: string, place: string, locale: string, signal: AbortSignal) =>
  askService<Record<string, Words>>(`/changes/${game}/words-of/${locale}/${place}`, signal);

export const tftChampions = (signal: AbortSignal) =>
  askService<TftChampion[]>("/changes/tft/champions.json", signal);

/** the list of changed files, as text (state/file-tree.ts reads it) */
export async function changedFiles(folder: string, signal: AbortSignal) {
  const response = await fetchWatched(`/changes/${folder}.files.txt`, { signal });
  if (!response.ok) {
    throw new Error(`files: ${response.status}`);
  }
  return await response.text();
}

/** a champion, an ability, an item, a card or an agent in cdragon/names/<language>.json */
export interface NamedThing {
  kind: string;
  /** "ahri", "3078"; in VALORANT and 2XKO an ability has its owner in front: "jett/Q" */
  key: string;
  /** an ability's */
  slot?: string;
  name: string;
  /** where it is another one */
  english?: string;
  /** whose it is, or its title */
  about?: string;
  /** below the patch's folder */
  icon?: string;
}

const ENGLISH = "en_us";

/** a file each language has of its own, in English when this one has none */
async function inLanguage<File>(folder: string, locale: string, signal: AbortSignal) {
  const load = async (language: string) => ({
    file: await askService<File>(`${folder}/${language}.json`, signal),
    locale: language,
  });
  try {
    return await load(locale);
  } catch (error) {
    const isMissing = error instanceof ServiceError && error.status === NOT_FOUND;
    if (!isMissing || locale === ENGLISH) {
      throw error;
    }
    return load(ENGLISH);
  }
}

/** the texts a patch of League added, changed and removed, and the language they are in */
export const textChanges = (patch: string, locale: string, signal: AbortSignal) =>
  inLanguage<TextsFile>(`/lol/${patch}/cdragon/texts/changes/lol`, locale || ENGLISH, signal);

/** what the things of a patch ("lol/16.24") are called */
export const namesOfPatch = (folder: string, locale: string, signal: AbortSignal) =>
  inLanguage<{ names: NamedThing[] }>(`/${folder}/cdragon/names`, locale || ENGLISH, signal);
