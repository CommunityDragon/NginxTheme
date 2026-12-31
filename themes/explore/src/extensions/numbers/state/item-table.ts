// The numbers of the table of all items: the price, every stat that some of them give, and what those stats would
// cost as basic items.
import { inPercent } from "../../../lib/amounts.ts";
import type { Translate } from "../../../lib/dict";
import type { NumberColumn, TableThing } from "../../../lib/number-table.ts";
import { inOrder } from "../../../lib/words.ts";
import type { ListedItem } from "./files";
import { amountOf, statName } from "./names.ts";

/** an item of the shop */
export interface ItemRow extends TableThing {
  item: ListedItem;
  worth?: Worth;
}

/** what the stats of an item cost as basic items */
export interface Worth {
  gold: number;
  /** one of the stats has no basic item: it is worth more than this */
  isAtLeast: boolean;
}

/** in the order a player looks for them; what comes later is after them */
export const STATS = [
  "abilityPower",
  "attackDamage",
  "health",
  "armor",
  "magicResist",
  "attackSpeed",
  "critChance",
  "abilityHaste",
  "mana",
  "moveSpeed",
  "lifeSteal",
];

/** the basic items that give a stat and nothing else: "Long Sword", which has the price of attack damage */
export function basicItems(items: ListedItem[]) {
  const cheapest = new Map<string, ListedItem>();
  for (const item of items) {
    const [stat, ...others] = Object.keys(item.stats);
    const isBasic = item.from.length === 0 && item.priceTotal > 0 && !item.summary;
    const known = cheapest.get(stat);
    if (stat && others.length === 0 && isBasic && !(known && known.priceTotal <= item.priceTotal)) {
      cheapest.set(stat, item);
    }
  }
  return cheapest;
}

/** the gold for an item's stats; undefined when none of them has a price */
export function worthOf({ stats }: ListedItem, basic: Map<string, ListedItem>): Worth | undefined {
  const given = Object.entries(stats);
  const priced = given.flatMap(([stat, value]) => {
    const item = basic.get(stat);
    return item ? (item.priceTotal / item.stats[stat]) * value : [];
  });
  if (priced.length === 0) {
    return undefined;
  }
  return {
    gold: Math.round(priced.reduce((sum, gold) => sum + gold, 0)),
    isAtLeast: priced.length < given.length,
  };
}

/** the items of a shop by name */
export function itemRows(
  items: ListedItem[],
  { lang, pictureOf }: { lang?: string; pictureOf: (icon?: string) => string },
): ItemRow[] {
  const basic = basicItems(items);
  return items
    .map((item) => ({
      key: String(item.id),
      name: item.name,
      lang,
      picture: pictureOf(item.icon),
      item,
      worth: worthOf(item, basic),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, window.CD.lang));
}

const PERCENT = /Percent$/;

/** the share of a stat stands behind the plain one: 25 and 7% move speed */
function statsIn(rows: ItemRow[]) {
  const given = new Set(rows.flatMap(({ item }) => Object.keys(item.stats)));
  const order = inOrder(
    STATS,
    [...given].map((stat) => stat.replace(PERCENT, "")),
  );
  return order.flatMap((stat) => [stat, `${stat}Percent`].filter((one) => given.has(one)));
}

/** "≥ 2300" for one with a stat that has no price */
const withLeast = (text: string, row?: ItemRow) => (row?.worth?.isAtLeast ? `≥ ${text}` : text);

const isKnownOfAll = (rows: ItemRow[]) => rows.every(({ worth }) => !worth?.isAtLeast);

const HUNDRED = 100;

/** a column for every stat that the items have; a new one shows by itself */
export function itemColumns(rows: ItemRow[], t: Translate): NumberColumn<ItemRow>[] {
  const stats = statsIn(rows);
  const names = stats.map((stat) => statName(stat, t));
  const nameOf = (stat: string) => {
    const name = statName(stat, t);
    const isTwice = names.filter((one) => one === name).length > 1;
    return isTwice && PERCENT.test(stat) ? `${name} %` : name;
  };

  return [
    {
      id: "price",
      name: t("n_price"),
      isLessBetter: true,
      read: ({ item }) => item.priceTotal,
      write: String,
    },
    {
      id: "worth",
      name: t("n_worth"),
      read: ({ worth }) => worth?.gold ?? null,
      write: (gold, row) => withLeast(String(gold), row),
      isAlike: isKnownOfAll,
    },
    {
      id: "efficiency",
      name: t("n_efficiency"),
      read: ({ item, worth }) =>
        worth && item.priceTotal > 0
          ? Math.round((worth.gold / item.priceTotal) * HUNDRED) / HUNDRED
          : null,
      write: (share, row) => withLeast(inPercent(share), row),
      isAlike: isKnownOfAll,
    },
    ...stats.map(
      (stat): NumberColumn<ItemRow> => ({
        id: stat,
        name: nameOf(stat),
        read: ({ item }) => item.stats[stat] ?? null,
        write: (value) => amountOf(stat, value),
      }),
    ),
  ];
}

/** what an item costs when its parts are there; the table has no room for it */
export const combineColumn = (t: Translate): NumberColumn<ItemRow> => ({
  id: "combine",
  name: t("n_combine"),
  isLessBetter: true,
  read: ({ item }) => (item.from.length > 0 ? item.price : null),
  write: String,
});
