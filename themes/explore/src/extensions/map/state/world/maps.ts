// The maps of a version that are .glb files: the list of them, put together with the names and the pictures
// that the game's other files have, under the headings that players know.
import type { Translate } from "../../../../lib/dict.ts";
import { lookupKey } from "../../../../lib/file-library.ts";
import { askService, ServiceError } from "../../../../lib/service.ts";
import { fileUrl } from "../../../../lib/version-pictures.ts";
import type { MapEntry, MapList } from "../names.ts";
import type { Callout, ListedWorld, WorldGame, WorldNames } from "./games.ts";

/** a map of the list, and what is known of it */
export interface WorldEntry extends MapEntry {
  world: ListedWorld;
}

export type WorldList = MapList<WorldEntry>;

const NOT_FOUND = 404;
const NO_NAMES: WorldNames = { names: new Map(), lang: undefined };

/** where a version has its maps */
export const folderOf = (version: string) => `/${version}/cdragon/models/`;
/** and a map cut into the pieces that the page draws */
export const tilesOf = (version: string, key: string) => `/${version}/cdragon/tiles/${key}/`;

/** no groups for a version without maps */
export async function loadWorlds(
  game: WorldGame,
  version: string,
  { signal: ended, t }: { signal: AbortSignal; t: Translate },
): Promise<WorldList> {
  const [worlds, names] = await Promise.all([
    listWorlds(version, ended),
    // without them the maps have the English names of the list
    game.loadNames(version, ended).catch(() => NO_NAMES),
  ]);
  return { groups: groupsOf(game, version, worlds, names, t), lang: names.lang };
}

async function listWorlds(version: string, ended: AbortSignal): Promise<ListedWorld[]> {
  try {
    const url = `${folderOf(version)}maps.json`;
    return (await askService<{ models: ListedWorld[] }>(url, ended)).models;
  } catch (error) {
    if (error instanceof ServiceError && error.status === NOT_FOUND) {
      return [];
    }
    throw error;
  }
}

/** a place with its name in the visitor's language, as far as the version has one */
const inWords =
  ({ lang }: WorldNames, words?: Map<string, string>) =>
  (place: Callout): Callout => {
    const name = words?.get(place.name);
    return name ? { ...place, name, english: place.name, lang } : { ...place, lang: "en" };
  };

export function groupsOf(
  game: WorldGame,
  version: string,
  worlds: ListedWorld[],
  words: WorldNames,
  t: Translate,
): WorldList["groups"] {
  const wordsOf = (id: string) => words.names.get(lookupKey(id));
  const entries = worlds
    .filter(({ file }) => file)
    .map((world): WorldEntry => {
      const { name = world.name, picture, places } = wordsOf(world.id) ?? {};
      return {
        id: world.key,
        name,
        picture: picture ? fileUrl(version, picture) : "",
        size: world.bytes,
        world: { ...world, places: world.places?.map(inWords(words, places)) },
      };
    })
    .sort((one, other) => one.name.localeCompare(other.name, window.CD.lang, { numeric: true }));
  const isTwin = ({ id, name }: WorldEntry) =>
    entries.some((other) => other.name === name && other.id !== id);

  return game.headings
    .map((heading) => ({
      map: heading,
      name: t(heading),
      maps: entries
        .filter(({ world }) => game.headingOf(world.key, wordsOf(world.id)) === heading)
        .map((entry) => (isTwin(entry) ? { ...entry, note: entry.id } : entry)),
    }))
    .filter(({ maps }) => maps.length > 0);
}
