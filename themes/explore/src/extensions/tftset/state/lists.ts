// The things of a kind in groups: what the text and the filter leave of them, in the order that the page shows.
import type { ReadonlySignal } from "@preact/signals";
import { folded } from "../../../lib/fold.ts";
import { nearestName, spelled } from "../../../lib/nearest-name.ts";
import { hasSearchWord } from "../../../lib/search-words.ts";
import { type Side, smallPicture } from "../../../lib/small-picture.ts";
import { type GameWord, inOrder, orderIn } from "../../../lib/words.ts";
import { type Kind, type ListKind, listOf, PARAMETERS } from "./address.ts";
import { statOf } from "./amounts.ts";
import type { Augment, Champion, Item, Trait } from "./files";
import type { Library } from "./library";

export type SetThing = Champion | Trait | Item | Augment;

/** the files of a set, and what the visitor narrows its lists down with */
export interface Narrowed extends Library {
  /** from when the game was a part of League */
  isOld: boolean;
  list: ReadonlySignal<Kind>;
  text: ReadonlySignal<string>;
  /** the stat of an item or the tier of an augment, "" for all */
  only: ReadonlySignal<string>;
  searchWords: (kind: string, key: string) => string[] | undefined;
}

type Known = Pick<Library, "byKey">;

const PICTURE = 80;

/** the address of a thing's small picture; its file is below the version's folder */
export const pictureOf = (version: string, icon: string, side: Side = PICTURE) =>
  smallPicture(`/${version}/${icon}`, side);

const byName = (one: { name: string }, other: { name: string }) =>
  one.name.localeCompare(other.name, window.CD.lang);

/** the names of a champion's traits, or of those an augment is for */
export const traitNames = (state: Known, keys: string[]) =>
  keys.flatMap((key) => state.byKey.traits.value.get(key)?.name ?? []);

/** the gold for a champion */
export const priceOfChampion = ({ price, cost }: Champion) => price ?? cost;

/** the champions with these keys, the cheapest first */
export const championsWith = (state: Known, keys: string[]) =>
  keys
    .flatMap((key) => state.byKey.champions.value.get(key) ?? [])
    .sort((a, b) => a.cost - b.cost || byName(a, b));

/** the champions of a trait, the cheapest first */
export const championsOf = (state: Known, { champions }: Trait) => championsWith(state, champions);

/** the breakpoints of a trait: "2 / 4 / 6". Some have two levels at the same one */
export const stepsOf = ({ levels }: Trait) =>
  [...new Set(levels.map(({ units }) => units))].join(" / ");

/** what the filter looks in, besides the name */
function moreWords(state: Known, thing: SetThing) {
  if ("cost" in thing) {
    return traitNames(state, thing.traits);
  }
  if ("isUnique" in thing && "levels" in thing) {
    return championsOf(state, thing).map(({ name }) => name);
  }
  return "tier" in thing ? [thing.description] : [];
}

/** the things of a list by name */
export const thingsOf = (state: Library, kind: ListKind): SetThing[] =>
  [...state[kind].value].sort(byName);

/** a name of the list that is nearly what was typed, "" for none */
export const nearestIn = (state: Narrowed) =>
  nearestName(
    state.text.value,
    thingsOf(state, listOf(state.list.value)).map(({ name }) => spelled(name)),
  );

/** whether what is typed is in its name or what belongs to it */
export function isFound(state: Narrowed, thing: SetThing) {
  const word = folded(state.text.value.trim());
  const kind = PARAMETERS[listOf(state.list.value)];
  return (
    word === "" ||
    wordsOf(state, thing).includes(word) ||
    hasSearchWord(state.searchWords(kind, thing.key), word)
  );
}

/** its name and what belongs to it, folded (lib/fold) */
export const wordsOf = (state: Known, thing: SetThing) =>
  folded([thing.name, ...moreWords(state, thing)].join(" "));

/** things under a heading */
export interface Group<T> {
  id: string;
  things: T[];
}

/** the things in groups; an id that came later is after those of the order */
const grouped = <T extends { name: string }>(
  order: readonly string[],
  things: T[],
  idOf: (thing: T) => string,
) =>
  inOrder(order, things.map(idOf)).map(
    (id): Group<T> => ({ id, things: things.filter((thing) => idOf(thing) === id).sort(byName) }),
  );

/** champions by what they cost */
export function byCost(champions: Champion[]) {
  const costs = [...new Set(champions.map(({ cost }) => cost))].sort((a, b) => a - b);
  return grouped(costs.map(String), champions, ({ cost }) => String(cost));
}

const ITEM_KINDS = [
  "craftable",
  "component",
  "emblem",
  "radiant",
  "shadow",
  "artifact",
  "support",
  "consumable",
  "special",
];

/** items by where they come from */
export const byItemKind = (items: Item[], words: GameWord[] = []) =>
  grouped(orderIn(words, "kind", ITEM_KINDS), items, ({ kind }) => kind);

const TIERS = ["silver", "gold", "prismatic"];

/** the augments of a champion in set 8, which had no tier */
export const NO_TIER = "none";

/** augments by tier; in the client of today those without one are not offered */
export function byTier(augments: Augment[], { isOld = false, words = [] as GameWord[] } = {}) {
  const without = augments.filter(({ tier }) => !tier).sort(byName);
  const groups = grouped(
    orderIn(words, "style", TIERS),
    augments.filter(({ tier }) => tier),
    ({ tier }) => tier ?? NO_TIER,
  );
  return isOld && without.length > 0 ? [...groups, { id: NO_TIER, things: without }] : groups;
}

/** the stats that an item gives */
export const statsIn = ({ stats }: Item) => Object.keys(stats).map(statOf);

/** whether the text and the picked stat leave an item */
export const isItemLeft = (state: Narrowed, item: Item) =>
  isFound(state, item) && (state.only.value === "" || statsIn(item).includes(state.only.value));

/** the trait of a single champion is not one that a team is built around */
export const UNIQUE = "unique";

/** what the text and the filter leave of each list, under its headings */
export const groupsIn = {
  champions: (state: Narrowed) =>
    byCost(state.champions.value.filter((champion) => isFound(state, champion))),
  traits: (state: Narrowed) =>
    grouped(
      ["traits", UNIQUE],
      state.traits.value.filter((trait) => isFound(state, trait)),
      ({ isUnique }) => (isUnique ? UNIQUE : "traits"),
    ),
  items: (state: Narrowed) =>
    byItemKind(
      state.items.value.filter((item) => isItemLeft(state, item)),
      state.words.value,
    ),
  augments: (state: Narrowed) =>
    byTier(
      state.augments.value.filter((augment) => isFound(state, augment)),
      { isOld: state.isOld, words: state.words.value },
    ).filter(({ id }) => state.only.value === "" || id === state.only.value),
};
