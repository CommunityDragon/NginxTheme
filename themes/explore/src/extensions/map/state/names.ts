// The maps of a patch and what they are called. Every .mapgeo of the maps' folders is one. TFT's arenas have
// names in every language and a picture in the client's data, the others the words of their file.
import { gameDataRoot, lolGameDataUrl } from "../../../lib/game-data";
import { getLocalized, langAttributeOf } from "../../../lib/localized";
import { serviceUrl } from "../../../lib/service-url";
import { FIRST_MAPS, MAPS_FOLDER } from "./address.ts";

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
  maps: Entry[];
}

export interface MapList<Entry = MapEntry> {
  groups: MapGroup<Entry>[];
  /** the language of the names, when it is not the page's */
  lang: string | undefined;
}

/** the maps' folders, as the list shows them; "sr" has older versions of the Rift */
const GROUPS = [
  { map: 11, folders: ["map11", "sr"] },
  { map: 12, folders: ["map12"] },
  { map: 453, folders: ["map453"] },
  { map: 30, folders: ["map30"] },
  { map: 22, folders: ["map22"] },
];

const HOWLING_ABYSS = 12;
/** TFT's: the only ones with names of their own */
const ARENAS = 22;

/** arenas whose picture has another name than their file */
const PICTURE_NAMES: Record<string, string> = {
  base_dragon_cloud: "draconiccloud",
  base_dragon_earth: "draconicmountain",
  base_dragon_fire: "draconicinfernal",
  base_dragon_ocean: "draconicocean",
  freljord_avarosan: "avarosa",
  freljord_frostguard: "frostguard",
  freljord_wintersclaw: "wintersclaw",
  ionicspark: "ionicsparkarena",
  project2021: "project",
  set5_5_dankestdungeon: "dawnofheroesdankestdungeon",
  set5_5_desertpath: "dawnofheroesdesertpath",
  set5_5_journeysbeginning: "dawnofheroesjourneysbeginning",
  set5_5_kitchen: "dawnofheroesgoldenbakery",
  set5_5_saloon: "dawnofheroeshighnoonsaloon",
  set5_chaos: "reckoningcourtofchaos",
  set5_harmony: "reckoningrealmofharmony",
  set5_lair: "reckoningcountspatula",
  set5_order: "reckoningorderofsanctum",
  set5_poolparty: "reckoningsplashparty",
  set6_chemtechplaza: "gizmosandgadgetschemtechplaza",
  set6_jinx: "gizmosandgadgetsjinxexplodyfunland",
  set6_shisastudy: "gizmosandgadgetsshisastudy",
  set6_skyhighstation: "gizmosandgadgetsskyhighstation",
  set6_vi: "gizmosandgadgetsvipummelpit",
  starguardian: "starguardianclassroom",
};

interface FileJson {
  name: string;
  type: string;
  size?: number;
}

interface ArenaJson {
  name: string;
  loadoutsIcon?: string;
}

/** the maps of a patch by game mode; `howlingAbyss` is that map's name, which the client's data lacks */
export async function loadMaps(patch: string, howlingAbyss: string): Promise<MapList> {
  const root = `${gameDataRoot(patch)}v1/`;
  const none = (): [never[], string] => [[], ""];
  const [files, [modes], [arenas, locale]] = await Promise.all([
    listFiles(patch),
    getLocalized<ModeJson[]>(`${root}maps.json`).catch(none),
    getLocalized<ArenaJson[]>(`${root}tftmapskins.json`).catch(none),
  ]);
  const entryOf = mapNames(modes, arenas, howlingAbyss);

  const groups = GROUPS.map(({ map, folders }) => {
    const main = FIRST_MAPS[folders[0]];
    const maps = folders
      .flatMap((folder) => files.get(folder) ?? [])
      .map(({ id, size }) => {
        const { name, icon } = entryOf(id);
        return { id, size, name, picture: lolGameDataUrl(patch, icon) };
      })
      .sort(
        (one, other) =>
          Number(other.id === main) - Number(one.id === main) ||
          one.name.localeCompare(other.name, window.CD.lang, { numeric: true }),
      );
    return { map, name: modeName(modes, map, howlingAbyss), maps };
  }).filter(({ maps }) => maps.length > 0);
  return { groups, lang: locale ? langAttributeOf(locale) : undefined };
}

interface ModeJson {
  id: number;
  name: string;
}

const modeName = (modes: ModeJson[], map: number, howlingAbyss: string) =>
  map === HOWLING_ABYSS ? howlingAbyss : (modes.find(({ id }) => id === map)?.name ?? `${map}`);

/** the name and picture of a map, given the client's lists for the patch */
export function mapNames(modes: ModeJson[], arenas: ArenaJson[], howlingAbyss: string) {
  const pictured = new Map(arenas.map((arena) => [pictureName(arena), arena]));
  return (id: string) => {
    const [folder, file] = id.split("/");
    const map = Number(folder.slice(3));
    const arena = map === ARENAS ? pictured.get(PICTURE_NAMES[file] ?? lettersOf(file)) : undefined;
    const name = id === FIRST_MAPS[folder] ? modeName(modes, map, howlingAbyss) : wordsOf(file);
    return { name: arena?.name ?? name, icon: arena?.loadoutsIcon };
  };
}

/** the maps' files by folder */
async function listFiles(patch: string) {
  const list = async (folder: string): Promise<FileJson[]> => {
    const response = await fetch(serviceUrl("json", `/${patch}/${MAPS_FOLDER}${folder}`));
    return response.ok ? response.json() : [];
  };
  const wanted = GROUPS.flatMap(({ folders }) => folders);
  const lists = await Promise.all(wanted.map((folder) => list(`${folder}/`)));
  return new Map(
    wanted.map((folder, i) => [
      folder,
      lists[i]
        .filter(({ name }) => name.endsWith(".mapgeo"))
        .map(({ name, size = 0 }) => ({
          id: `${folder}/${name.slice(0, -".mapgeo".length)}`,
          size,
        })),
    ]),
  );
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
