// The numbers of the table of all champions of a set, with one, two or three stars.
import { asWritten, inPercent, written } from "../../../lib/amounts.ts";
import type { Translate } from "../../../lib/dict";
import type { NumberColumn, TableThing } from "../../../lib/number-table.ts";
import type { Side } from "../../../lib/small-picture";
import { costColor } from "../../../lib/tft-costs.ts";
import { inOrder, wordFor } from "../../../lib/words.ts";
import { starOf } from "./amounts.ts";
import type { Champion } from "./files";
import { priceOfChampion } from "./lists.ts";

/** a champion with a number of stars */
export interface ChampionRow extends TableThing {
  /** by the stat, as exact as the table writes them; null for what the game leaves empty */
  values: Record<string, number | null>;
}

/** what is worked out from the stats of the files */
interface Worked {
  cost: number;
  damagePerSecond: number | null;
  effectiveHealth: number | null;
  effectiveHealthMagic: number | null;
}

/** in the order in which players look at them; what the files have besides comes after them */
const ORDER = [
  "cost",
  "health",
  "attackDamage",
  "attackSpeed",
  "damagePerSecond",
  "armor",
  "magicResist",
  "effectiveHealth",
  "effectiveHealthMagic",
  "mana",
  "startingMana",
  "range",
];

/** more is not better, and less is not either */
const NEUTRAL = ["mana", "startingMana"];

const SHARES = ["critChance", "critDamage"];

const HUNDRED = 100;
const SPEED_DIGITS = 2;

/** 100 armor takes half of the damage away: with it twice as much is needed */
const withResist = (health: number | null, resist: number | null) =>
  health === null || resist === null ? null : Math.round(health * (1 + resist / HUNDRED));

const exact = (stat: string, value: number) =>
  stat === "attackSpeed" ? Number(value.toFixed(SPEED_DIGITS)) : asWritten(value);

/** every number of a champion with so many stars */
function valuesOf(champion: Champion, stars: number) {
  const plain: Record<string, number | null> = {};
  for (const [stat, value] of Object.entries(champion.stats)) {
    plain[stat] = Array.isArray(value) ? (starOf(value, stars) ?? null) : value;
  }
  const { health, attackDamage, attackSpeed, armor, magicResist } = plain;
  const worked: Worked = {
    cost: priceOfChampion(champion),
    damagePerSecond: attackDamage && attackSpeed ? Math.round(attackDamage * attackSpeed) : null,
    effectiveHealth: withResist(health, armor),
    effectiveHealthMagic: withResist(health, magicResist),
  };
  const known = Object.entries(plain).map(([stat, value]) => [
    stat,
    value === null || SHARES.includes(stat) ? value : exact(stat, value),
  ]);
  return { ...Object.fromEntries(known), ...worked } as ChampionRow["values"];
}

/** the champions of a set */
export const championRows = (
  champions: Champion[],
  {
    stars,
    lang,
    pictureOf,
  }: { stars: number; lang?: string; pictureOf: (icon: string, side: Side) => string },
): ChampionRow[] =>
  champions
    .map((champion) => ({
      key: champion.key,
      name: champion.name,
      lang,
      picture: pictureOf(champion.icon, 80),
      pictureLarge: pictureOf(champion.icon, 160),
      ring: costColor(champion.cost),
      values: valuesOf(champion, stars),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, window.CD.lang));

function textOf(stat: string, value: number) {
  if (SHARES.includes(stat)) {
    return inPercent(value);
  }
  return stat === "attackSpeed" ? value.toFixed(SPEED_DIGITS) : written(value);
}

/** in most sets armor and magic resist are the same: then one column says both */
const isOneHealth = (rows: ChampionRow[]) =>
  rows.every(({ values }) => values.effectiveHealth === values.effectiveHealthMagic);

function nameOf(stat: string, t: Translate, isOne: boolean) {
  const name = t("stat_effectiveHealth");
  switch (stat) {
    case "cost":
      return t("cost");
    case "effectiveHealth":
      return isOne ? name : `${name}: ${t("stat_armor")}`;
    case "effectiveHealthMagic":
      return `${name}: ${t("stat_magicResist")}`;
    default:
      return wordFor(t, "stat", stat);
  }
}

/** a column for every stat that the champions have; a new one shows by itself */
export function championColumns(rows: ChampionRow[], t: Translate): NumberColumn<ChampionRow>[] {
  const isOne = isOneHealth(rows);
  const stats = inOrder(
    ORDER,
    rows.flatMap(({ values }) => Object.keys(values)),
  ).filter((stat) => !(isOne && stat === "effectiveHealthMagic"));
  return stats.map((stat) => ({
    id: stat,
    name: nameOf(stat, t, isOne),
    isLessBetter: stat === "cost",
    read: ({ values }) => values[stat] ?? null,
    write: (value) => textOf(stat, value),
    ...(NEUTRAL.includes(stat) && { isAlike: () => false }),
  }));
}
