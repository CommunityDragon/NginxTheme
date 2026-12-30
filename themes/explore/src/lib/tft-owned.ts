// The names and pictures of what players of Teamfight Tactics own, for the pages about its models and sounds. The
// game's own lists have all of it since 18.7; for a version before, League's client knows most by number.
import { createFileLibrary } from "./file-library.ts";
import { gameDataRoot, lolGameDataUrl } from "./game-data.ts";
import { getLocalized, langAttributeOf } from "./localized.ts";
import {
  COLLECTION,
  type Collectible,
  hasCollectionLists,
  type ListedCollectible,
  nameOf,
} from "./tft-collection.ts";
import { setLocale } from "./tft-set.ts";
import { fileUrl } from "./version-pictures.ts";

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

type OwnedKind = "legends" | "arenas" | "booms" | "portals";

/** the names of a list; empty when neither game has them */
export async function loadOwned(
  version: string,
  kind: OwnedKind,
  ended: AbortSignal,
): Promise<OwnedList> {
  if (!hasCollectionLists(version)) {
    return loadFromClient(version, kind);
  }

  const files = createFileLibrary<Record<OwnedKind, Collectible[]>>(
    version,
    [kind],
    setLocale(version),
    ended,
    { light: { legends: { word: COLLECTION.legends } } },
  );
  try {
    await files.want(kind);
  } catch {
    return loadFromClient(version, kind);
  }
  const things = files.lists[kind].value.map((thing) => ownedOf(version, thing));
  return { things, lang: files.lang.value };
}

const ownedOf = (version: string, thing: ListedCollectible): OwnedThing => ({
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
