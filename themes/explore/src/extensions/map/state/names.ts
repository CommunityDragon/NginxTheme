// The maps of a patch and what they are called. Every .mapgeo of the maps' folders is one, whatever the folders
// are: a map that a patch brings needs nothing here. TFT's arenas have names in every language and a picture
// in the client's data, the others the words of their file.
import { fetchWatched } from "../../../lib/fetch-watched.ts";
import { gameDataRoot, lolGameDataUrl } from "../../../lib/game-data.ts";
import { getLocalized, langAttributeOf } from "../../../lib/localized.ts";
import { serviceUrl } from "../../../lib/service-url.ts";
import { MAPS_FOLDER } from "./address.ts";

export interface MapEntry {
  /** its folder and file: "map11/base_srx" */
  id: string;
  name: string;
  /** a picture, "" for none */
  picture: string;
  /** how many bytes its shape has */
  size: number;
  /** what tells it from another one with its name */
  note?: string;
}

export interface MapGroup<Entry = MapEntry> {
  /** the map's number in the game: 11 for Summoner's Rift; other games have words for their kinds of maps */
  map: number | string;
  name: string;
  /** the one that the game is mostly played on comes first */
  maps: Entry[];
}

export interface MapList<Entry = MapEntry> {
  groups: MapGroup<Entry>[];
  /** the language of the names, when it is not the page's */
  lang: string | undefined;
}

const HOWLING_ABYSS = 12;
/** TFT's: the only ones with names of their own */
const ARENAS = 22;

/** the old arenas whose picture has nothing of their file's name. Every other one is found by its name */
const PICTURE_NAMES: Record<string, string> = {
  base_dragon_cloud: "draconiccloud",
  base_dragon_earth: "draconicmountain",
  base_dragon_fire: "draconicinfernal",
  base_dragon_ocean: "draconicocean",
  set5_5_kitchen: "dawnofheroesgoldenbakery",
  set5_lair: "reckoningcountspatula",
  set5_poolparty: "reckoningsplashparty",
  set6_vi: "gizmosandgadgetsvipummelpit",
};

interface FileJson {
  name: string;
  type: string;
  size?: number;
}

/** a map of the client's list */
interface ModeJson {
  id: number;
  name: string;
  /** the game's own word for it, which a folder may have too: "SR" */
  mapStringId?: string;
}

interface ArenaJson {
  name: string;
  loadoutsIcon?: string;
}

/** a map of the finished list (cdragon/maps/), with the version of it that the game starts with */
interface StartJson {
  key: string;
  version: string | null;
}

/** what the patch says about its maps */
export interface MapFacts {
  modes: ModeJson[];
  arenas: ArenaJson[];
  starts: StartJson[];
  /** the name of that map, which the client's data lacks */
  howlingAbyss: string;
}

/** a map's file: "map11/base_srx" */
type MapFile = Pick<MapEntry, "id" | "size">;

/** the maps of a patch by game mode */
export async function loadMaps(patch: string, howlingAbyss: string): Promise<MapList> {
  const root = `${gameDataRoot(patch)}v1/`;
  const none = (): [never[], string] => [[], ""];
  const [files, { maps: starts = [] }, [modes], [arenas, locale]] = await Promise.all([
    listFiles(patch),
    askJson<{ maps?: StartJson[] }>(`/${patch}/cdragon/maps/en_us.json`, {}),
    getLocalized<ModeJson[]>(`${root}maps.json`).catch(none),
    getLocalized<ArenaJson[]>(`${root}tftmapskins.json`).catch(none),
  ]);

  const groups = groupMaps(files, { modes, arenas, starts, howlingAbyss }).map((group) => {
    const [main, ...others] = group.maps.map(({ icon, ...map }) => ({
      ...map,
      picture: lolGameDataUrl(patch, icon),
    }));
    others.sort((one, other) =>
      one.name.localeCompare(other.name, window.CD.lang, { numeric: true }),
    );
    return { ...group, maps: [main, ...others] };
  });
  return { groups, lang: locale ? langAttributeOf(locale) : undefined };
}

/** the maps of each game mode with their names, the main one first */
export function groupMaps(files: MapFile[], facts: MapFacts) {
  const byMap = new Map<number | string, MapFile[]>();
  for (const file of files) {
    const map = mapIn(file.id, facts);
    byMap.set(map, [...(byMap.get(map) ?? []), file]);
  }

  const nameOf = mapNames(facts, files);
  return [...byMap]
    .sort(([one], [other]) => placeOf(one) - placeOf(other))
    .map(([map, found]) => {
      const main = mainOf(found, facts);
      const maps = [main, ...found.filter((file) => file !== main)];
      return {
        map,
        name: modeName(map, facts),
        maps: maps.map((file) => ({ ...file, ...nameOf(file.id, file === main) })),
      };
    });
}

/** the number of the map that a file is of: older versions of the Rift are in "sr". A folder without one stands
 *  for itself */
function mapIn(id: string, { modes }: MapFacts) {
  const [folder] = id.split("/");
  const number = /^map(\d+)$/.exec(folder)?.[1];
  const mode = modes.find(({ mapStringId }) => mapStringId?.toLowerCase() === folder);
  return number ? Number(number) : (mode?.id ?? folder);
}

/** by their numbers, with the many arenas of TFT after all others */
const placeOf = (map: number | string) =>
  map === ARENAS || typeof map === "string" ? Number.MAX_SAFE_INTEGER : map;

/** a file without anything to draw is smaller */
const DRAWN = 100_000;

/** the one that the game itself starts with, as far as it says so. Arena starts with an empty one, round which it
 *  puts the others */
function mainOf(files: MapFile[], facts: MapFacts) {
  const drawn = files.filter(({ size }) => size > DRAWN);
  return (
    drawn.find(({ id }) => isStart(id, facts)) ??
    drawn.find(({ id }) => /^map\d+\/base$/.test(id)) ??
    drawn[0] ??
    files[0]
  );
}

/** whether the game says that a match on this map starts with this version of it */
export const isStart = (id: string, { starts }: MapFacts) =>
  starts.some(({ key, version }) => id === `${key}/${version}`);

function modeName(map: number | string, { modes, howlingAbyss }: MapFacts) {
  const mode = modes.find(({ id }) => id === map)?.name;
  const folder = typeof map === "number" ? `map${map}` : map;
  return map === HOWLING_ABYSS ? howlingAbyss : (mode ?? wordsOf(folder));
}

/** the name and picture of a map. The main version of one has the name of its game mode */
function mapNames(facts: MapFacts, files: MapFile[]) {
  const arenaOf = arenaNames(facts, files);
  return (id: string, isMain: boolean) => {
    const file = id.split("/")[1];
    const map = mapIn(id, facts);
    const arena = map === ARENAS ? arenaOf(file) : undefined;
    const name = isMain ? modeName(map, facts) : wordsOf(file);
    return { name: arena?.name ?? name, icon: arena?.loadoutsIcon };
  };
}

/** TFT's arenas by their files. The game links the two nowhere, but their names have the same words: the picture of
 *  "set6_jinx" is "GizmosandGadgets_JinxExplodyFunLand" */
function arenaNames({ arenas }: MapFacts, files: MapFile[]) {
  const pictured = new Map(arenas.map((arena) => [pictureName(arena), arena]));
  const same = (file: string) => PICTURE_NAMES[file] ?? lettersOf(file);
  const taken = new Set(files.map(({ id }) => same(id.split("/")[1])));
  const free = [...pictured.keys()].filter((name) => name && !taken.has(name));

  return (file: string) => {
    const word = lettersOf(file.replace(SET, ""));
    const alike =
      word.length < CLEAR ? [] : free.filter((name) => name.includes(word) || word.includes(name));
    return pictured.get(same(file)) ?? (alike.length === 1 ? pictured.get(alike[0]) : undefined);
  };
}

/** the set that an arena came with, in front of its name: "set5_5_" */
const SET = /^set\d+_(\d+_)?/;
/** how many letters tell one arena from all others */
const CLEAR = 4;

/** the first map of a folder, or of all for a page that is not on one; undefined for a folder without maps */
export const firstMapIn = ({ groups }: MapList, folder: string) =>
  groups.flatMap(({ maps }) => maps).find(({ id }) => !folder || id.startsWith(`${folder}/`))?.id;

/** the maps' files, of whichever folders there are */
async function listFiles(patch: string): Promise<MapFile[]> {
  const list = (folder: string) =>
    askJson<FileJson[]>(serviceUrl("json", `/${patch}/${MAPS_FOLDER}${folder}`), []);
  const folders = (await list("")).filter(({ type }) => type === "directory");
  const lists = await Promise.all(folders.map(({ name }) => list(`${name}/`)));
  return folders.flatMap(({ name: folder }, i) =>
    lists[i]
      .filter(({ name }) => name.endsWith(".mapgeo"))
      .map(({ name, size = 0 }) => ({
        id: `${folder}/${name.slice(0, -".mapgeo".length)}`,
        size,
      })),
  );
}

/** a file as JSON, `none` where the server has none */
async function askJson<Json>(url: string, none: Json): Promise<Json> {
  const response = await fetchWatched(url);
  return response.ok ? response.json() : none;
}

const lettersOf = (text: string) => text.toLowerCase().replace(/[^a-z\d]/g, "");

/** ".../TFTMapSkins/Square_Battlefield_Lg_Backstage_Dusk.png" as "backstagedusk" */
const pictureName = ({ loadoutsIcon = "" }: ArenaJson) =>
  lettersOf(/Battlefield_Lg_(.+)\.png$/i.exec(loadoutsIcon)?.[1] ?? "");

/** "sr_seasonal_map" as "Sr seasonal map" and "arenab" as "Arena B": a file's name to read */
export function wordsOf(file: string) {
  const words = file
    .replace(/^arena([a-z]+)$/, (_, rest) => `arena ${rest.length > 1 ? rest : rest.toUpperCase()}`)
    .split("_")
    .filter(Boolean)
    .join(" ")
    .replace(/([a-z])(\d)/g, "$1 $2");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
