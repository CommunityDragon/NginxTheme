// What players of Teamfight Tactics own: little legends, arenas, booms, portals, emotes and icons
// (src/extensions/collection): which lists there are, since when, and what the keys in them say. lib/tft-owned.ts has
// the names for other pages.

import { viewRoot } from "./view-root.ts";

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

/** what an address calls one of them: "legend" */
export type CollectionWord = (typeof COLLECTION)[CollectionKind];

/** the versions that have the lists; the extension's manifest has the same ones */
const VERSIONS = /^tft\/(?:latest|pbe|18\.7|(?:19|[2-9]\d)\.\d+)$/;

/** whether the version ("tft/latest") has them */
export const hasCollectionLists = (version: string) => VERSIONS.test(version);

/** whether it has them and the visitor did not turn the page off */
export const hasCollection = (version: string) =>
  hasCollectionLists(version) && !window.CD.disabledExtensions.collection;

/** the page of one of them: ("tft/latest", "arena", "ionicspark") */
export const collectionPageUrl = (version: string, kind: CollectionWord, key: string) =>
  `${viewRoot(version)}?view=collection&${kind}=${encodeURIComponent(key)}`;

/** the key of a legend or a boom without that of its level, whose number is not always that of its stars */
export const withoutLevel = (key: string) => key.replace(/_tier\d+$/, "");

/** a feature, a species, a group */
export interface Named {
  key: string;
  name: string;
}

/** what the lists know of a thing: the light file has no more (lib/file-library), so a list that needs something else
 *  has to get it there first. The paths of the pictures are below the version's folder */
export interface ListedCollectible {
  key: string;
  itemId: number;
  /** a few have none */
  name: string | null;
  rarity: string;
  stars: number | null;
  /** large */
  picture: string | null;
  /** small; the light files have it where it is another picture: of legends and emotes */
  icon?: string | null;
  tags: Named[];
  species?: (Named & { id: number }) | null;
  group?: (Named & { id: number }) | null;
}

/** a thing of cdragon/<list>/<language>.json */
export interface Collectible extends ListedCollectible {
  /** the one the game's servers use */
  id: string;
  description: string | null;
  icon: string | null;
  /** in a circle, and beside a reward */
  circleIcon?: string | null;
  rewardIcon?: string | null;
  /** the key of its 3D model */
  model?: string | null;
}

/** "" for one without */
export const nameOf = ({ name }: Pick<ListedCollectible, "name">) => name?.trim() ?? "";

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
