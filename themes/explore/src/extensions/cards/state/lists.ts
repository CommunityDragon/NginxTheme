// The lists of the overviews: what the filters and the typed text leave of a kind, in order and in groups.
import { type Entry, filtered } from "../../../lib/filtered.ts";
import { folded } from "../../../lib/fold.ts";
import { newestFirst } from "../../../lib/runeterra.ts";
import { inOrder, orderIn, placeIn } from "../../../lib/words.ts";
import {
  COLLECTIBLES,
  type CollectibleKind,
  type FilterName,
  type Filters,
  type Kind,
  type ThingKind,
} from "./address.ts";
import { collectibleValues, collectionOf, collectionsIn } from "./collectibles.ts";
import type {
  Adventure,
  Collectible,
  Item,
  ListedCard,
  ListedChampion,
  Power,
  Relic,
  Thing,
} from "./files.ts";
import type { Library } from "./library.ts";
import { wordFor } from "./names.ts";

/** things under a heading */
export interface Group {
  /** the key of its title */
  id: string;
  kind: ThingKind;
  things: Thing[];
}

/** a cost of 8 stands for 8 and more */
export const HIGH_COST = 8;

const costOf = (cost: number) => String(Math.min(cost, HIGH_COST));

/** two sets have the same name, and one keyword is two: those are one choice in a filter */
function namesakesOf(library: Library, kind: "sets" | "keywords", ids: string[]) {
  const things = library.lists[kind].value;
  const names = new Set(things.filter(({ id }) => ids.includes(id)).map(({ name }) => name));
  return [...ids, ...things.filter(({ name }) => name && names.has(name)).map(({ id }) => id)];
}

type Values = Partial<Record<FilterName, string[]>>;

/** the same for all collectibles */
const forCollectibles = <T>(one: (kind: CollectibleKind) => T) =>
  Object.fromEntries(COLLECTIBLES.map((kind) => [kind, one(kind)])) as Record<CollectibleKind, T>;

/** what each filter compares with */
const VALUES: { [K in ThingKind]: (thing: never) => Values } = {
  cards: (card: ListedCard) => ({
    region: card.regions,
    cost: [costOf(card.cost)],
    type: [card.type ?? ""],
    rarity: [card.rarity ?? ""],
    set: [card.set ?? ""],
    keyword: card.keywords,
  }),
  champions: (champion: ListedChampion) => ({
    region: champion.regions,
    style: [champion.playStyle ?? ""],
    difficulty: [String(champion.difficulty ?? "")],
  }),
  relics: ({ rarity }: Relic) => ({ rarity: [rarity ?? ""] }),
  powers: ({ rarity, kind }: Power) => ({ rarity: [rarity ?? ""], source: [kind ?? ""] }),
  items: ({ rarity }: Item) => ({ rarity: [rarity ?? ""] }),
  adventures: ({ region, stars }: Adventure) => ({
    region: [region ?? ""],
    // half stars are with the whole ones below them
    stars: stars === null ? [] : [String(Math.max(1, Math.floor(stars)))],
  }),
  ...forCollectibles(() => collectibleValues),
};

/** the filters with every id that a picked one stands for */
function wideFilters(library: Library, filters: Filters): Filters {
  const { set, keyword, collection } = filters;
  return {
    ...filters,
    ...(set && { set: namesakesOf(library, "sets", set) }),
    ...(keyword && { keyword: namesakesOf(library, "keywords", keyword) }),
    ...(collection && { collection: collection.map((id) => collectionOf(library, id) ?? id) }),
  };
}

const RARITIES = ["common", "rare", "epic", "legendary", "special"];

/** one that came later is after the others, and what has none after that */
const rarityOrder = ({ rarity }: { rarity: string | null }) =>
  rarity ? placeIn(RARITIES, rarity) : RARITIES.length + 1;

/** what the game does not list comes after what it does */
const UNLISTED = RARITIES.length + 2;

/** what the things of a kind are in order of, before their names */
const ORDERS: { [K in ThingKind]: (thing: never) => number } = {
  // the few without a picture come last
  cards: ({ cost, picture }: ListedCard) => (picture ? cost : Number.POSITIVE_INFINITY),
  champions: () => 0,
  relics: rarityOrder,
  powers: (power: Power) => (power.isListed ? 0 : UNLISTED) + rarityOrder(power),
  items: (item: Item) => (item.isListed ? 0 : UNLISTED) + rarityOrder(item),
  adventures: ({ stars }: Adventure) => stars ?? Number.POSITIVE_INFINITY,
  ...forCollectibles(() => newestFirst),
};

/** the texts of a thing that the filter looks in, besides its name */
function textsOf(library: Library, thing: Thing) {
  const texts = ["description" in thing ? thing.description : ""];
  if ("subtypes" in thing) {
    texts.push(thing.levelUp?.description ?? "");
    texts.push(...thing.subtypes.map((id) => wordFor(library, "subtypes", id)));
  }
  if ("title" in thing) {
    texts.push(thing.title, ...thing.starPowers.map(({ description }) => description));
  }
  if ("collection" in thing) {
    texts.push(thing.collection ?? "");
  }
  return texts.join("\n");
}

/** the things of a kind, ready to be looked through. Those without a name are only on their own page */
export function entriesOf(library: Library, kind: ThingKind): Entry<Thing>[] {
  const things = library.lists[kind].value as Thing[];
  const compare = new Intl.Collator(window.CD.lang, { numeric: true }).compare;
  const orderOf = ORDERS[kind] as (thing: Thing) => number;
  return things
    .filter(({ name }) => name !== "")
    .map((thing) => ({ thing, order: orderOf(thing) }))
    .sort((a, b) => a.order - b.order || compare(a.thing.name, b.thing.name))
    .map(({ thing }) => ({
      thing,
      name: folded(thing.name),
      text: folded(textsOf(library, thing)),
    }));
}

/** what is left of the entries: first those with the typed text in their name, then in their text */
export const foundIn = (
  library: Library,
  entries: Entry<Thing>[],
  { kind, filters, text }: { kind: ThingKind; filters: Filters; text: string },
): Thing[] =>
  filtered(entries, VALUES[kind] as (thing: Thing) => Values, {
    filters: wideFilters(library, filters),
    text,
  });

/** the group of a thing, and the order of the groups; a kind that came later has its own after them. The title of a
 *  group is its key in the texts */
const GROUPS: { [K in ThingKind]: { ids: string[]; groupOf: (thing: never) => string } } = {
  cards: {
    ids: ["collectible", "others"],
    groupOf: ({ isCollectible }: ListedCard) => (isCollectible ? "collectible" : "others"),
  },
  champions: { ids: ["champions"], groupOf: () => "champions" },
  relics: { ids: ["relics"], groupOf: () => "relics" },
  powers: {
    ids: ["source_champion", "source_adventure", "source_foe", "source_relic"],
    groupOf: ({ kind }: Power) => `source_${kind ?? "adventure"}`,
  },
  items: { ids: ["items"], groupOf: () => "items" },
  adventures: {
    ids: ["adventures", "monthly", "arcane"],
    groupOf: ({ kind }: Adventure) => (kind === "adventure" ? "adventures" : kind),
  },
  ...forCollectibles((kind) => ({
    ids: [kind, "unowned"],
    groupOf: ({ isCollectible }: Collectible) => (isCollectible ? kind : "unowned"),
  })),
};

/** the things under their headings, without the headings that have none */
export function groupsOf(kind: ThingKind, things: Thing[]): Group[] {
  const { ids, groupOf } = GROUPS[kind];
  const idOf = groupOf as (thing: Thing) => string;
  return inOrder(ids, things.map(idOf)).map((id) => ({
    id,
    kind,
    things: things.filter((thing) => idOf(thing) === id),
  }));
}

/** the kinds of things that a list has */
export const kindsIn = (list: Kind): readonly ThingKind[] =>
  list === "collection" ? COLLECTIBLES : [list];

/** the ids that a filter can have in a version, in the order of the game or of their size */
export function choicesOf(library: Library, kind: Kind, name: FilterName): string[] {
  if (name === "collection") {
    return collectionsIn(
      kindsIn(kind).flatMap((one) => library.lists[one].value as Thing[]) as Collectible[],
    );
  }

  const used = new Set(
    kindsIn(kind).flatMap((one) => {
      const valuesOf = VALUES[one] as (thing: Thing) => Values;
      return (library.lists[one].value as Thing[]).flatMap((thing) => valuesOf(thing)[name] ?? []);
    }),
  );
  used.delete("");
  const { regions, sets, words } = library.lists;
  // the game gives no name to the sets that nobody should look for
  for (const nameless of sets.value.filter((set) => !set.name)) {
    used.delete(nameless.id);
  }

  const orderOf = (group: string, known: string[] = []) => orderIn(words.value, group, known);
  const orders: Partial<Record<FilterName, readonly string[]>> = {
    region: regions.value.map(({ id }) => id),
    set: sets.value.map(({ id }) => id),
    type: orderOf("types"),
    style: orderOf("playStyles"),
    rarity: kind === "cards" ? orderOf("rarities", RARITIES) : RARITIES,
    source: orderOf("source", ["champion", "adventure", "foe", "relic"]),
  };
  const order = orders[name];
  return order ? inOrder(order, used) : [...used].sort((a, b) => Number(a) - Number(b));
}
