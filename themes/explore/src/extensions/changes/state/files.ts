// What the server wrote down about a whole patch (Server repo, changes/), under /changes/lol/, /changes/tft/ and so
// on. What it says about one thing is in lib/changes/files.ts.

import type { Entry, Text, Thing, Words } from "../../../lib/changes/files.ts";
import { fetchWatched } from "../../../lib/fetch-watched.ts";
import { askService, ServiceError } from "../../../lib/service.ts";
import type { TextsFile } from "./texts";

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

export const wordsOfPatch = (game: string, patch: string, locale: string, signal: AbortSignal) =>
  askService<Words>(`/changes/${game}/words/${patch}/${locale}.json`, signal);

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
