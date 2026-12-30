// What players of Teamfight Tactics own: little legends, arenas, booms, portals, emotes and icons
// (src/extensions/collection), for the pages that show or name them. The game's own lists have all of it since
// 18.7; for a version before, League's client knows most by number.
import { createFileLibrary } from "./file-library.ts";
import { gameDataRoot, lolGameDataUrl } from "./game-data.ts";
import { getLocalized, langAttributeOf } from "./localized.ts";
import { setLocale } from "./tft-set.ts";
import { fileUrl } from "./version-pictures.ts";

/** the lists by their names, each with what one of its things is called in an address */
export const COLLECTION = {
  legends: "legend",
  arenas: "arena",
  booms: "boom",
  portals: "portal",
  emotes: "emote",
  icons: "icon",
} as const;

export type CollectionKind = keyof typeof COLLECTION;

/** the versions that have the lists; the extension's manifest has the same ones */
const VERSIONS = /^tft\/(?:latest|pbe|18\.7|(?:19|[2-9]\d)\.\d+)$/;

/** whether the version ("tft/latest") has them and the visitor did not turn the page off */
export const hasCollection = (version: string) =>
  VERSIONS.test(version) && !window.CD.disabledExtensions.collection;

/** the page of one of them */
export const collectionPageUrl = (version: string, kind: CollectionKind, key: string) =>
  `/${version}/?view=collection&${COLLECTION[kind]}=${encodeURIComponent(key)}`;

/** a feature, a species, a group */
export interface Named {
  key: string;
  name: string;
}

/** a thing of cdragon/<list>/<language>.json. The paths of its pictures are below the version's folder */
export interface Collectible {
  key: string;
  /** the one the game's servers use */
  id: string;
  itemId: number;
  /** a few have none */
  name: string | null;
  description: string | null;
  rarity: string;
  stars: number | null;
  /** large, small, in a circle, and beside a reward */
  picture: string | null;
  icon: string | null;
  circleIcon?: string | null;
  rewardIcon?: string | null;
  tags: Named[];
  species?: (Named & { id: number }) | null;
  group?: (Named & { id: number }) | null;
  /** the key of its 3D model */
  model?: string | null;
}

/** what other pages say about one, whichever list it is from */
export interface OwnedThing {
  /** "" in League's client */
  key: string;
  itemId: number;
  /** "" for the few without one */
  name: string;
  /** the species of a legend, the group of an arena */
  family: string;
  /** "" when it is not known */
  rarity: string;
  /** 0 when they are not known */
  stars: number;
  /** the address of its picture, "" for one without */
  picture: string;
}

export interface OwnedList {
  things: OwnedThing[];
  /** of the names, when they are not in the page's language */
  lang?: string;
}

/** "" for one without */
export const nameOf = ({ name }: Pick<Collectible, "name">) => name?.trim() ?? "";

/** the rarity that says nothing about a thing */
export const PLAIN = "standard";

/** which of the lists has a thing, by what the lists of the sounds call it */
export const SOUND_KINDS = {
  tactician: "legends",
  arena: "arenas",
  boom: "booms",
  portal: "portals",
} as const;

/** how a legend is drawn: a champion made small, a champion as it is, or an animal. The lists do not say it, only
 *  the keys do; a way that is new stands with the animals */
export function legendStyle(key: string) {
  if (key.startsWith("chibi")) {
    return "chibis";
  }
  return key.startsWith("styletwo") ? "unbound" : "legends";
}

/** the makers' folder that a picture is in: "boom_donuts", which has the sounds of the thing too */
export const makersFolder = (picture: string) =>
  /(?:^|\/)gamefeatures\/([^/]+)\//.exec(picture)?.[1] ?? "";

type OwnedKind = "legends" | "arenas" | "booms" | "portals";

/** the names of a list; empty when neither game has them */
export async function loadOwned(
  version: string,
  kind: OwnedKind,
  ended: AbortSignal,
): Promise<OwnedList> {
  if (!VERSIONS.test(version)) {
    return loadFromClient(version, kind);
  }

  const files = createFileLibrary<Record<OwnedKind, Collectible[]>>(
    version,
    [kind],
    setLocale(version),
    ended,
  );
  try {
    await files.want(kind);
  } catch {
    return loadFromClient(version, kind);
  }
  const things = files.lists[kind].value.map((thing) => ownedOf(version, thing));
  return { things, lang: files.lang.value };
}

const ownedOf = (version: string, thing: Collectible): OwnedThing => ({
  key: thing.key,
  itemId: thing.itemId,
  name: nameOf(thing),
  family: (thing.species ?? thing.group)?.name ?? "",
  rarity: thing.rarity,
  stars: thing.stars ?? 0,
  picture: thing.picture ? fileUrl(version, thing.picture) : "",
});

/** the same thing in League's client */
interface ClientThing {
  itemId: number;
  name: string;
  loadoutsIcon: string;
  speciesName?: string;
  groupName?: string;
}

/** its files; it has none of the portals */
const CLIENT_FILES: Partial<Record<OwnedKind, string>> = {
  legends: "companions",
  arenas: "tftmapskins",
  booms: "tftdamageskins",
};

/** League's client has the names of the newest version and of the next one */
async function loadFromClient(version: string, kind: OwnedKind): Promise<OwnedList> {
  const client = version === "tft/pbe" ? "lol/pbe" : "lol/latest";
  const file = CLIENT_FILES[kind];
  if (!file) {
    return { things: [] };
  }

  try {
    const url = `${gameDataRoot(client)}v1/${file}.json`;
    const [things, locale] = await getLocalized<ClientThing[]>(url);
    const owned = things.map((thing) => ({
      key: "",
      itemId: thing.itemId,
      name: thing.name.trim(),
      family: thing.speciesName ?? thing.groupName ?? "",
      rarity: "",
      stars: 0,
      picture: lolGameDataUrl(client, thing.loadoutsIcon),
    }));
    return { things: owned, lang: langAttributeOf(locale) };
  } catch {
    return { things: [] };
  }
}
