// Where a version's page and files are, and the page of a thing of Teamfight Tactics. Up to patch
// 16.16 that game was a part of League's client: what 12.4 changed in it is at /lol/12.4/ with &game=tft.
import {
  COLLECTION,
  type CollectionWord,
  collectionPageUrl,
  hasCollection,
} from "../../../lib/tft-collection.ts";
import { oldSetOf, tftFolder } from "../../../lib/tft-old-sets.ts";
import { hasOldSet, hasSet, setPageUrl } from "../../../lib/tft-set.ts";

/** the folder of a version: "lol/16.24", "tft/19.2", and "lol/12.4" for Teamfight Tactics too */
export const folderOf = (game: string, version: string) =>
  game === "tft" ? tftFolder(version) : `${game}/${version}`;

/** whether the folder is another game's, so that the address has to say which game the page is about */
export const isGuestIn = (folder: string, game: string) => !folder.startsWith(`${game}/`);

/** the game a page is about: its folder's, or the one the address asks for if that was a part of it */
export function gameIn(folder: string) {
  const asked = new URLSearchParams(location.search).get("game");
  return asked === "tft" && oldSetOf(folder) ? asked : folder.split("/")[0];
}

/** kinds with a page for each of theirs */
const WITH_PAGE: Record<string, string> = {
  champions: "champion",
  traits: "trait",
  items: "item",
  augments: "augment",
};

/** what the changes call a thing, without the number of its set: "camille6", "vi6b", "19_ahri" and
 *  "arcanist19_emblem". League's items and augments never had one */
function keyInSet(folder: string, kind: string, key: string) {
  if (hasSet(folder)) {
    return key.replace(/^\d\d_/, "").replace(/([a-z])\d\d(_|$)/, "$1$2");
  }
  return /^(?:champions|traits)$/.test(kind) ? key.replace(/\d+b?$/, "") : key;
}

/** what players collect; the legends are called what League calls them */
const COLLECTED: Record<string, CollectionWord> = { ...COLLECTION, companions: COLLECTION.legends };

/** the page of a thing of Teamfight Tactics: with its numbers in its set, or among what players collect; undefined
 *  when the version has none */
export function setPageOf(folder: string, kind: string, key: string) {
  const collected = COLLECTED[kind];
  if (collected) {
    return hasCollection(folder) ? collectionPageUrl(folder, collected, key) : undefined;
  }

  const one = WITH_PAGE[kind];
  return one && (hasSet(folder) || hasOldSet(folder))
    ? setPageUrl(folder, one, keyInSet(folder, kind, key))
    : undefined;
}
