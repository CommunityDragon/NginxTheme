// The things of a kind as rows of a list and in groups: a picture, a name, and what a filter looks in.
import { folded } from "../../../lib/fold.ts";
import { nearestName, spelled } from "../../../lib/nearest-name.ts";
import { hasSearchWord } from "../../../lib/search-words.ts";
import { type Side, smallPicture } from "../../../lib/small-picture.ts";
import { type GameWord, inOrder, orderIn } from "../../../lib/words.ts";
import { listOf, PARAMETERS } from "./address.ts";
import type { Augment, Champion, Item, Trait } from "./files";
import { isInShop } from "./rules.ts";
import type { SetState } from "./tftset";

/** one row */
export interface Row {
  key: string;
  name: string;
  /** a small picture */
  icon: string;
  /** the name and more, folded (lib/fold) */
  words: string;
  /** in gold, of a champion */
  cost?: number;
  /** of an augment */
  tier?: string | null;
}

const PICTURE = 80;

/** the address of a thing's small picture; its file is below the version's folder */
export const pictureOf = (version: string, icon: string, side: Side = PICTURE) =>
  smallPicture(`/${version}/${icon}`, side);

const byName = (one: { name: string }, other: { name: string }) =>
  one.name.localeCompare(other.name, window.CD.lang);

/** the names of a champion's traits, or of those an augment is for */
export const traitNames = (state: SetState, keys: string[]) =>
  keys.flatMap((key) => state.byKey.traits.value.get(key)?.name ?? []);

/** the gold for a champion */
export const priceOfChampion = ({ price, cost }: Champion) => price ?? cost;

/** the champions with these keys, the cheapest first */
export const championsWith = (state: SetState, keys: string[]) =>
  keys
    .flatMap((key) => state.byKey.champions.value.get(key) ?? [])
    .sort((a, b) => a.cost - b.cost || byName(a, b));

/** the champions of a trait, the cheapest first */
export const championsOf = (state: SetState, { champions }: Trait) =>
  championsWith(state, champions);

/** the breakpoints of a trait: "2 / 4 / 6". Some have two levels at the same one */
export const stepsOf = ({ levels }: Trait) =>
  [...new Set(levels.map(({ units }) => units))].join(" / ");

/** what the filter looks in, besides the name */
function moreWords(state: SetState, thing: Champion | Trait | Item | Augment) {
  if ("cost" in thing) {
    return traitNames(state, thing.traits);
  }
  if ("isUnique" in thing && "levels" in thing) {
    return championsOf(state, thing).map(({ name }) => name);
  }
  return "tier" in thing ? [thing.description] : [];
}

/** what is typed in the filter, as the names are compared */
export const wordOf = (state: SetState) => folded(state.filter.value.trim());

/** a name of the list that is nearly what was typed, "" for none */
export const nearestIn = (state: SetState) =>
  nearestName(
    state.filter.value,
    rowsOf(state).map(({ name }) => spelled(name)),
  );

/** whether what is typed in the filter is in its name or what belongs to it */
export function isFound(state: SetState, thing: Champion | Trait | Item | Augment) {
  const word = wordOf(state);
  return word === "" || wordsOf(state, thing).includes(word) || matchesWord(state, thing.key, word);
}

export function matchesWord(state: SetState, key: string, word: string) {
  const kind = PARAMETERS[listOf(state.picks.value.kind)];
  return hasSearchWord(state.searchWords(kind, key), word);
}

/** its name and what belongs to it, folded (lib/fold) */
export const wordsOf = (state: SetState, thing: Champion | Trait | Item | Augment) =>
  folded([thing.name, ...moreWords(state, thing)].join(" "));

/** the rows of the kind that shows, by name; in the shop the champions it can offer */
export function rowsOf(state: SetState): Row[] {
  const { kind } = state.picks.value;
  const things: (Champion | Trait | Item | Augment)[] =
    kind === "shop" && state.hasCopies.value
      ? state.champions.value.filter(isInShop)
      : state[listOf(kind)].value;
  return [...things].sort(byName).map((thing) => ({
    key: thing.key,
    name: thing.name,
    icon: pictureOf(state.version, thing.icon),
    words: wordsOf(state, thing),
    cost: "cost" in thing ? thing.cost : undefined,
    tier: "tier" in thing ? thing.tier : undefined,
  }));
}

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
