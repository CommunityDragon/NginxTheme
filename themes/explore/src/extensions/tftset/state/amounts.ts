// How the page writes a champion's stats and what an item gives.
import { inPercent, type Stat, written } from "../../../lib/amounts.ts";
import type { Translate } from "../../../lib/dict";
import { wordFor } from "../../../lib/words.ts";
import { MOST_STARS } from "./address.ts";
import type { ChampionStats, Item } from "./files.ts";

/** what an item gives as a plain number */
const PLAIN = ["health", "armor", "magicResist", "mana", "manaRegen"];

/** and as a share */
const SHARES = [
  "attackDamage",
  "abilityPower",
  "attackSpeed",
  "critChance",
  "dodgeChance",
  "omnivamp",
  "damageAmp",
  "durability",
];

const FLAT = /Flat$/;

/** the stats of items in the order of the page */
export const STATS = [
  "attackDamage",
  "abilityPower",
  "attackSpeed",
  "critChance",
  "dodgeChance",
  "health",
  "armor",
  "magicResist",
  "mana",
  "manaRegen",
  "omnivamp",
  "damageAmp",
  "durability",
];

/** the files do not say it: of a stat that came later, a whole number is taken as it is */
const isPlain = (id: string, value: number) =>
  PLAIN.includes(id) || FLAT.test(id) || (!SHARES.includes(id) && Number.isInteger(value));

/** the stat of one of an item's numbers: older sets have "attackDamageFlat", which is 10 and not 10% */
export const statOf = (id: string) => id.replace(FLAT, "");

/** the stats of an item: "25%" Attack damage */
export const givenBy = ({ stats }: Item, t: Translate) =>
  Object.entries(stats).map(([id, value]) => ({
    id,
    name: wordFor(t, "stat", statOf(id)),
    amount: isPlain(id, value) ? `+${written(value)}` : `+${inPercent(value)}`,
  }));

const isNumber = (value: number | null): value is number => value !== null;

/** the number of a star, or that of the highest one before it */
export function starOf(list: (number | null)[] | null, stars: number) {
  const numbers = (list ?? []).filter(isNumber);
  return numbers.at(Math.min(stars, numbers.length) - 1);
}

/** the number of a star, and those of all of them beside it when they differ */
function perStar(list: (number | null)[] | null, stars: number) {
  const numbers = (list ?? []).filter(isNumber);
  const value = starOf(list, stars);
  if (value === undefined) {
    return undefined;
  }
  // the files of older sets do not say it of the fourth star
  const isUnknown = stars > MOST_STARS && list?.[stars - 1] === null;
  return {
    value: isUnknown ? "–" : written(value),
    aside: new Set(numbers).size > 1 ? numbers.map(written).join("/") : undefined,
  };
}

const plain = (value: number | null) => (isNumber(value) ? { value: written(value) } : undefined);

const manaOf = ({ mana, startingMana }: ChampionStats) =>
  mana ? { value: `${written(startingMana ?? 0)} / ${written(mana)}` } : undefined;

/** a champion's stats with so many stars, without those the game does not say */
export function statsOf(stats: ChampionStats, stars: number, t: Translate): Stat[] {
  const { critChance, critDamage, attackSpeed } = stats;
  const known = {
    health: perStar(stats.health, stars),
    mana: manaOf(stats),
    attackDamage: perStar(stats.attackDamage, stars),
    attackSpeed: attackSpeed ? { value: attackSpeed.toFixed(2) } : undefined,
    armor: plain(stats.armor),
    magicResist: plain(stats.magicResist),
    critChance:
      critChance && critDamage
        ? { value: inPercent(critChance), aside: `× ${inPercent(critDamage)}` }
        : undefined,
    range: plain(stats.range),
  };
  return Object.entries(known).flatMap(([id, amount]) =>
    amount ? [{ id, name: t(`stat_${id}`), ...amount }] : [],
  );
}

/** closer to none or all than one digit after the point can say */
const LEAST_CHANCE = 0.001;
/** what is left of 1 after many small steps */
const ROUNDING = 1e-9;
const TENTH = 0.1;

/** how likely something is: "42.0%", and "< 0.1%" for what is nearly impossible */
export function chanceText(chance: number) {
  if (chance < ROUNDING) {
    return "0%";
  }
  if (chance > 1 - ROUNDING) {
    return "100%";
  }
  if (chance < LEAST_CHANCE) {
    return "< 0.1%";
  }
  return chance > 1 - LEAST_CHANCE ? "> 99.9%" : `${(chance * 100).toFixed(1)}%`;
}

/** the same where there is little room: "42%", "6.8%" */
export const chanceInShort = (chance: number) =>
  chance >= TENTH ? `${Math.round(chance * 100)}%` : chanceText(chance);
