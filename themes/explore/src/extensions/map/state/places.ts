// The places of a map of League that one can fly to: towers, camps, shops, and where players start. A patch has one
// list of them for all languages (cdragon/maps/places.json), and the names of the monsters in a file for each.
import type { Translate } from "../../../lib/dict.ts";
import { langAttributeOf, riotLocale } from "../../../lib/localized.ts";
import { placeIn } from "../../../lib/words.ts";

export interface Place {
  id: string;
  /** whose it is: the text with that name */
  side: "blueSide" | "redSide" | "neutral";
  name: string;
  /** the language of the name, when it is not the page's */
  lang?: string;
  /** in the viewer's space: the game's x goes the other way */
  x: number;
  y: number;
  z: number;
}

interface PlaceJson {
  id: string;
  kind: string;
  name: string | null;
  team: number | null;
  lane: "top" | "mid" | "bot" | null;
  tier: "outer" | "inner" | "inhibitor" | "nexus" | null;
  position: number[];
  height?: number;
  monsters?: { key: string }[];
}

/** what is on the list, in this order. A plant or the way of the minions is no place to go to */
const KINDS = ["spawn", "nexus", "inhibitor", "tower", "shop", "camp", "island"];
/** a team's number in the game; a camp has the side in its name: the game calls blue "order" and red "chaos" */
const BLUE = 100;
const RED = 200;
/** a place without a side has its number at the end of its name */
const NUMBER = /\d+$/;
const BLUE_CAMP = /^camp\/order-/;
const RED_CAMP = /^camp\/chaos-/;

/** whose name goes first where two would lie on each other over the map: the camps are what one looks for */
const NAMED_FIRST = ["camp", "nexus", "tower", "inhibitor", "shop", "spawn", "island"];

const TOWERS = {
  outer: "towerOuter",
  inner: "towerInner",
  inhibitor: "towerInhibitor",
  nexus: "towerNexus",
};

/** the names of the monsters, by their keys, and the language they are in */
interface Names {
  monsters: Record<string, string | null>;
  lang: string | undefined;
}

/** the order of the names over the map. What nobody owns, like Baron, goes before the camps of a side */
export const rankOfPlace = ({ id, side }: Pick<Place, "id" | "side">) =>
  placeIn(NAMED_FIRST, id.split("/")[0]) * 2 + (side === "neutral" ? 0 : 1);

/** the places of a map ("map11/base_srx"), none for a map or a patch without */
export async function loadPlaces(root: string, id: string, t: Translate): Promise<Place[]> {
  const folder = `${root}cdragon/maps/`;
  const locale = riotLocale() || "en_us";
  const [list, own] = await Promise.all([
    read<{ places: Record<string, PlaceJson[]> }>(`${folder}places.json`),
    read<InfoJson>(`${folder}${locale}.json`),
  ]);
  const found = list?.places[own ? listOf(own, id) : id] ?? [];
  return namePlaces(found, { monsters: own?.monsters ?? {}, lang: langAttributeOf(locale) }, t);
}

interface InfoJson {
  maps: { key: string; versions: { version: string; places?: string }[] }[];
  monsters: Names["monsters"];
}

/** a version of a map may have the places of another one */
function listOf({ maps }: InfoJson, id: string) {
  const [folder, version] = id.split("/");
  const versions = maps.find(({ key }) => key === folder)?.versions ?? [];
  return versions.find((candidate) => candidate.version === version)?.places ?? id;
}

export function namePlaces(list: PlaceJson[], names: Names, t: Translate): Place[] {
  const going = list
    .filter(({ kind }) => KINDS.includes(kind))
    .sort((one, other) => KINDS.indexOf(one.kind) - KINDS.indexOf(other.kind));
  const hasLanes = new Set(going.flatMap(({ lane }) => lane ?? [])).size > 1;
  const places = going.map((place): Place => {
    const { id, position, height = 0 } = place;
    const [x, z] = position;
    return { id, side: sideOf(place), x: -x, y: height, z, ...nameOf(place, hasLanes, names, t) };
  });

  // two of the same name get a number each
  const alike = (place: Place) =>
    places.filter(({ side, name }) => side === place.side && name === place.name);
  return places.map((place) => {
    const same = alike(place);
    return same.length > 1 ? { ...place, name: `${place.name} ${same.indexOf(place) + 1}` } : place;
  });
}

function sideOf({ id, team }: PlaceJson): Place["side"] {
  if (team === BLUE || BLUE_CAMP.test(id)) {
    return "blueSide";
  }
  return team === RED || RED_CAMP.test(id) ? "redSide" : "neutral";
}

function nameOf(
  { id, kind, name, team, lane, tier, monsters = [] }: PlaceJson,
  hasLanes: boolean,
  names: Names,
  t: Translate,
): Pick<Place, "name" | "lang"> {
  if (kind === "camp") {
    const [{ key } = { key: "" }] = monsters;
    if (/relic$/i.test(key)) {
      return { name: t("healthRelic") };
    }
    const monster = names.monsters[key];
    return monster ? { name: monster, lang: names.lang } : { name: name ?? key, lang: "en" };
  }
  if (kind === "island" || (kind === "spawn" && !team)) {
    const [number] = NUMBER.exec(id) ?? [""];
    return { name: t(kind === "island" ? "island" : "start", { number }) };
  }
  const what = kind === "tower" && tier ? t(TOWERS[tier]) : t(kind);
  return { name: lane && hasLanes && tier !== "nexus" ? `${what} · ${t(lane)}` : what };
}

/** undefined for a file that is not there */
async function read<Json>(url: string): Promise<Json | undefined> {
  const response = await fetch(url).catch(() => undefined);
  return response?.ok ? response.json().catch(() => undefined) : undefined;
}
