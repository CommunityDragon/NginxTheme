// The lists of the overviews: what the filters and the typed text leave of a kind, in order and in groups.
import type { FilterName, Filters, Kind } from "./address.ts";
import type { Adventure, Card, Champion, Item, Power, Relic, Thing } from "./files.ts";
import type { Library } from "./library.ts";
import { wordFor } from "./names.ts";

/** things under a heading */
export interface Group {
  /** the key of its title */
  id: string;
  things: Thing[];
}

/** without accents and capitals */
export const folded = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** a thing with what the filter looks in */
interface Entry {
  thing: Thing;
  name: string;
  text: string;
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

/** what each filter compares with */
const VALUES: { [K in Kind]: (thing: never) => Values } = {
  cards: (card: Card) => ({
    region: card.regions,
    cost: [costOf(card.cost)],
    type: [card.type ?? ""],
    rarity: [card.rarity ?? ""],
    set: [card.set],
    keyword: card.keywords,
  }),
  champions: (champion: Champion) => ({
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
};

/** the filters with every id that a picked one stands for */
function wideFilters(library: Library, filters: Filters): Filters {
  const { set, keyword } = filters;
  return {
    ...filters,
    ...(set && { set: namesakesOf(library, "sets", set) }),
    ...(keyword && { keyword: namesakesOf(library, "keywords", keyword) }),
  };
}

const fits = (values: Values, filters: Filters) =>
  Object.entries(filters).every(([name, ids]) =>
    values[name as FilterName]?.some((value) => ids.includes(value)),
  );

const RARITIES = ["common", "rare", "epic", "legendary", "special"];

const rarityOrder = ({ rarity }: { rarity: string | null }) => {
  const at = RARITIES.indexOf(rarity ?? "");
  return at < 0 ? RARITIES.length : at;
};

/** what the things of a kind are in order of, before their names */
const ORDERS: { [K in Kind]: (thing: never) => number } = {
  // the few without a picture come last
  cards: ({ cost, picture }: Card) => (picture ? cost : Number.POSITIVE_INFINITY),
  champions: () => 0,
  relics: rarityOrder,
  powers: (power: Power) => (power.isListed ? 0 : RARITIES.length + 1) + rarityOrder(power),
  items: (item: Item) => (item.isListed ? 0 : RARITIES.length + 1) + rarityOrder(item),
  adventures: ({ stars }: Adventure) => stars ?? Number.POSITIVE_INFINITY,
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
  return texts.join("\n");
}

/** the things of a kind, ready to be looked through. Those without a name are only on their own page */
export function entriesOf(library: Library, kind: Kind): Entry[] {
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
export function foundIn(
  library: Library,
  entries: Entry[],
  { kind, filters, text }: { kind: Kind; filters: Filters; text: string },
): Thing[] {
  const word = folded(text.trim());
  const wide = wideFilters(library, filters);
  const valuesOf = VALUES[kind] as (thing: Thing) => Values;
  const fitting = entries.filter(({ thing }) => fits(valuesOf(thing), wide));
  if (word === "") {
    return fitting.map(({ thing }) => thing);
  }
  const named = fitting.filter(({ name }) => name.includes(word));
  const told = fitting.filter(({ name, text }) => !name.includes(word) && text.includes(word));
  return [...named, ...told].map(({ thing }) => thing);
}

/** the group of a thing; the title of the group is its key in the texts */
const GROUPS: { [K in Kind]: { ids: string[]; groupOf: (thing: never) => string } } = {
  cards: {
    ids: ["collectible", "others"],
    groupOf: ({ isCollectible }: Card) => (isCollectible ? "collectible" : "others"),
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
};

/** the things under their headings, without the headings that have none */
export function groupsOf(kind: Kind, things: Thing[]): Group[] {
  const { ids, groupOf } = GROUPS[kind];
  const idOf = groupOf as (thing: Thing) => string;
  return ids
    .map((id) => ({ id, things: things.filter((thing) => idOf(thing) === id) }))
    .filter((group) => group.things.length > 0);
}

/** the ids that a filter can have in a version, in the order of the game or of their size */
export function choicesOf(library: Library, kind: Kind, name: FilterName): string[] {
  const valuesOf = VALUES[kind] as (thing: Thing) => Values;
  const used = new Set(
    (library.lists[kind].value as Thing[]).flatMap((thing) => valuesOf(thing)[name] ?? []),
  );
  used.delete("");
  const { regions, sets, words } = library.lists;
  const wordsOf = (group: string) =>
    words.value.filter((word) => word.kind === group).map(({ id }) => id);

  const inOrder: Partial<Record<FilterName, string[]>> = {
    region: regions.value.map(({ id }) => id),
    set: sets.value.filter((set) => set.name).map(({ id }) => id),
    type: wordsOf("types"),
    style: wordsOf("playStyles"),
    rarity: kind === "cards" ? ["common", "rare", "epic", "champion"] : RARITIES,
    source: ["champion", "adventure", "foe", "relic"],
  };
  const known = inOrder[name];
  return known
    ? known.filter((id) => used.has(id))
    : [...used].sort((a, b) => Number(a) - Number(b));
}
