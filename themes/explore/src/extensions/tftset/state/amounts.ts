// How the page writes a champion's stats and what an item gives.
import { inPercent, type Stat, written } from "../../../lib/amounts.ts";
import type { Translate } from "../../../lib/dict";
import type { ChampionStats, Item } from "./files.ts";

/** what an item gives as a plain number; everything else is a share */
const PLAIN = new Set(["health", "armor", "magicResist", "mana", "manaRegen"]);

/** the stats of an item: "25%" Attack damage */
export const givenBy = ({ stats }: Item, t: Translate) =>
  Object.entries(stats).map(([id, value]) => ({
    id,
    name: t(`stat_${id}`),
    amount: PLAIN.has(id) ? `+${written(value)}` : `+${inPercent(value)}`,
  }));

const isNumber = (value: number | null): value is number => value !== null;

/** the number of a star, and those of all of them beside it when they differ */
function perStar(list: (number | null)[] | null, stars: number) {
  const numbers = (list ?? []).filter(isNumber);
  if (numbers.length === 0) {
    return undefined;
  }
  return {
    value: written(numbers[Math.min(stars, numbers.length) - 1]),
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
