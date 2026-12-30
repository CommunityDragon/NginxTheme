// Guardians, boards, card backs, emotes and icons: the order of their lists, what the filters compare
// with, and what belongs to the same collection.
import type { FilterIds } from "../../../lib/filtered.ts";
import { COLLECTIBLES, type CollectibleKind } from "./address.ts";
import type { Collectible, Listed } from "./files.ts";
import { type Library, thingOf } from "./library.ts";

/** one of them with its kind */
export type ListedCollectible = Extract<Listed, { kind: CollectibleKind }>;

/** what a filter has that only asks whether something is so */
export const YES = "1";

const DAY_MS = 86_400_000;
/** more days than there are since 1970 */
const FAR = 1e6;

/** the newest first, then what has no day; what nobody can own comes after all others */
export const newestFirst = ({ released, isCollectible }: Collectible) =>
  (isCollectible ? 0 : 2 * FAR) + (released ? -Date.parse(released) / DAY_MS : FAR);

/** what the filters compare with; only icons have a region */
export const collectibleValues = (thing: Collectible & { region?: string | null }): FilterIds => ({
  rarity: [thing.rarity ?? ""],
  collection: [thing.collection ?? ""],
  region: [thing.region ?? ""],
  store: thing.price === null ? [] : [YES],
  legacy: thing.isLegacy ? [YES] : [],
});

/** The name of a collection. The address has the id of one of its things for it, whichever that is: the
 *  names are others in every language. */
export const collectionOf = (library: Pick<Library, "byId">, id: string) =>
  COLLECTIBLES.map((kind) => thingOf(library, kind, id)).find((thing) => thing)?.collection;

/** the collections there are, each by the id of the first thing in it */
export function collectionsIn(things: Collectible[]): string[] {
  const ids = new Map<string, string>();
  for (const { id, collection } of things) {
    if (collection && !ids.has(collection)) {
      ids.set(collection, id);
    }
  }
  return [...ids.values()];
}

/** what else there is to own in the collection of a thing, by kind */
export function alongWith(library: Library, thing: Collectible) {
  const isAlong = (other: Collectible) =>
    other.collection === thing.collection && other.isCollectible && other.id !== thing.id;

  return COLLECTIBLES.map((kind) => ({
    kind,
    things: thing.collection
      ? (library.lists[kind].value as Collectible[])
          .filter(isAlong)
          .sort((a, b) => newestFirst(a) - newestFirst(b))
      : [],
  })).filter(({ things }) => things.length > 0);
}
