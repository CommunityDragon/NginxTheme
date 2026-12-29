// The overviews: what there is of each kind, in the order a player looks for it.
import type { Augment, Item, Rune } from "./files.ts";
import { isFinished } from "./stats.ts";

/** things under a heading */
export interface Group<T> {
  id: string;
  /** a name from the game; without one the strings have it under the id */
  title?: string;
  /** a rune tree has a row for each choice */
  rows: T[][];
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, window.CD.lang);

const byPrice = (a: Item, b: Item) => a.priceTotal - b.priceTotal || byName(a, b);

function shelfOf(item: Item) {
  const { categories, from, to } = item;
  if (categories.includes("Boots")) {
    return "boots";
  }
  if (categories.includes("Consumable") || categories.includes("Trinket")) {
    return "consumables";
  }
  if (isFinished(item)) {
    return "finished";
  }
  if (to.length === 0) {
    return "starter";
  }
  return from.length > 0 ? "parts" : "basic";
}

const SHELVES = ["finished", "boots", "parts", "basic", "starter", "consumables"];

/** items as in a shop: the finished ones first */
export function shelves(items: Item[]): Group<Item>[] {
  return SHELVES.map((id) => ({
    id,
    rows: [items.filter((item) => shelfOf(item) === id).sort(byPrice)],
  })).filter(({ rows }) => rows[0].length > 0);
}

/** the trees in the order the game has them */
const TREES = [8000, 8100, 8200, 8400, 8300];
const ROWS = ["keystone", "1", "2", "3"];
const SHARD = "shard";

/** the trees with their rows, and the stat shards */
export function trees(runes: Rune[]): Group<Rune>[] {
  const grown = TREES.map((tree) => {
    const own = runes.filter((rune) => rune.tree === tree);
    return {
      id: String(tree),
      title: own[0]?.treeName,
      rows: ROWS.map((row) => own.filter((rune) => rune.row === row)),
    };
  });
  const shards = { id: "shards", rows: [runes.filter(({ row }) => row === SHARD)] };
  return [...grown, shards].filter(({ rows }) => rows.some((row) => row.length > 0));
}

const RARITIES = ["prismatic", "gold", "silver"];
const OTHER = "event";

const rarityOf = ({ rarity }: Augment) => (RARITIES.includes(rarity) ? rarity : OTHER);

/** augments by rarity, the best first */
export function rarities(augments: Augment[]): Group<Augment>[] {
  const sorted = [...augments].sort(byName);
  return [...RARITIES, OTHER]
    .map((id) => ({ id, rows: [sorted.filter((augment) => rarityOf(augment) === id)] }))
    .filter(({ rows }) => rows[0].length > 0);
}
