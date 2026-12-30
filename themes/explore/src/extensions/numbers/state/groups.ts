// The overviews: what there is of each kind, in the order a player looks for it.
import { type GameWord, inOrder, orderIn } from "../../../lib/words.ts";
import type { ListedAugment, ListedItem, Rune } from "./files.ts";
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

const byPrice = (a: ListedItem, b: ListedItem) => a.priceTotal - b.priceTotal || byName(a, b);

function shelfOf(item: ListedItem) {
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
export function shelves(items: ListedItem[]): Group<ListedItem>[] {
  return SHELVES.map((id) => ({
    id,
    rows: [items.filter((item) => shelfOf(item) === id).sort(byPrice)],
  })).filter(({ rows }) => rows[0].length > 0);
}

/** the trees in the order the game has them */
const TREES = ["8000", "8100", "8200", "8400", "8300"];
const ROWS = ["keystone", "1", "2", "3"];

/** what is of no tree: the stat shards */
const NO_TREE = "shards";

const treeOf = ({ tree }: Rune) => (tree ? String(tree) : NO_TREE);

/** the runes in the rows of their trees, and the stat shards */
export function trees(runes: Rune[], words: GameWord[] = []): Group<Rune>[] {
  const current = runes.filter(isCurrent);
  const grown = inOrder(orderIn(words, "tree", TREES), current.map(treeOf)).map((id) => {
    const own = current.filter((rune) => treeOf(rune) === id);
    const rows = inOrder(
      ROWS,
      own.map(({ row = "" }) => row),
    );
    return {
      id,
      title: own[0].treeName,
      rows: rows.map((name) => own.filter(({ row }) => row === name)),
    };
  });
  return [...grown.filter(({ id }) => id !== NO_TREE), ...grown.filter(({ id }) => id === NO_TREE)];
}

/** a rune people can take today */
export const isCurrent = ({ row }: Rune) => row !== undefined;

const RARITIES = ["prismatic", "gold", "silver", "eventchoice"];

/** augments by rarity, the best first */
export function rarities(
  augments: ListedAugment[],
  words: GameWord[] = [],
): Group<ListedAugment>[] {
  const sorted = [...augments].sort(byName);
  const ids = sorted.map(({ rarity }) => rarity);
  return inOrder(orderIn(words, "rarity", RARITIES), ids).map((id) => ({
    id,
    rows: [sorted.filter(({ rarity }) => rarity === id)],
  }));
}
