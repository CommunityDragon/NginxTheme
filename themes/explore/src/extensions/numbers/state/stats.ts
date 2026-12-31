// A champion's stats at a level with items, and what a formula is multiplied with.
import type { Build } from "./address";
import type { Champion, Item, ListedItem } from "./files";

/** what a champion has on their own, what items add, and both */
export interface Stat {
  base: number;
  bonus: number;
  total: number;
}

/** the stats by the names the files have for them ("abilityPower") */
export type Stats = Record<string, Stat>;

/** how many times the growth per level a champion has got at a level: it speeds up */
const growthAt = (level: number) => (level - 1) * (0.7025 + 0.0175 * (level - 1));

/** a stat of a champion at a level, without items */
export const grownTo = ({ stats }: Pick<Champion, "stats">, stat: string, level: number) =>
  (stats[stat] ?? 0) + (stats[`${stat}PerLevel`] ?? 0) * growthAt(level);

/** stats that are a share: two of 30% leave 49% of what they take away */
const SHARES = new Set([
  "armorPenetrationPercent",
  "magicPenetrationPercent",
  "tenacity",
  "slowResist",
]);

/** all items together */
function sumOf(items: Item[]) {
  const sum: Record<string, number> = {};
  for (const item of items) {
    for (const [stat, value] of Object.entries(item.stats)) {
      const before = sum[stat] ?? 0;
      sum[stat] = SHARES.has(stat) ? 1 - (1 - before) * (1 - value) : before + value;
    }
  }
  return sum;
}

const PERCENT = 100;

/** very fast and very slow champions gain and lose less */
function moveSpeed(raw: number) {
  if (raw > 490) {
    return raw * 0.5 + 230;
  }
  if (raw > 415) {
    return raw * 0.8 + 83;
  }
  return raw < 220 ? raw * 0.5 + 110 : raw;
}

/** some items raise a whole stat, such as Rabadon's Deathcap: how much, by the game's name for it */
const raisedBy = (items: Item[], name: string) =>
  1 + items.reduce((share, { values }) => share + (values?.[name]?.[0] ?? 0), 0);

/** the stats of a champion with a build */
export function statsOf(champion: Pick<Champion, "stats">, build: Build, items: Item[]): Stats {
  const own = champion.stats;
  const worn = sumOf(items);
  const growth = growthAt(build.level);
  const grown = (stat: string) => grownTo(champion, stat, build.level);
  const add = (base: number, bonus = 0): Stat => ({ base, bonus, total: base + bonus });

  const power = (worn.abilityPower ?? 0) + build.abilityPower;
  // the growth of the attack speed is in percent, and counts as a bonus
  const faster = ((own.attackSpeedPerLevel ?? 0) * growth) / PERCENT + (worn.attackSpeed ?? 0);
  const speed = moveSpeed(
    (own.moveSpeed + (worn.moveSpeed ?? 0)) * (1 + (worn.moveSpeedPercent ?? 0)),
  );
  // an item's mana is no energy or fury
  const hasMana = (own.manaPerLevel ?? 0) > 0;

  return {
    health: add(grown("health"), (worn.health ?? 0) * raisedBy(items, "HPAmp")),
    healthRegen: add(
      grown("healthRegen"),
      (worn.healthRegen ?? 0) + (worn.baseHealthRegenPercent ?? 0) * grown("healthRegen"),
    ),
    mana: add(grown("mana"), hasMana ? worn.mana : 0),
    manaRegen: add(
      grown("manaRegen"),
      hasMana ? (worn.manaRegen ?? 0) + (worn.baseManaRegenPercent ?? 0) * grown("manaRegen") : 0,
    ),
    attackDamage: add(grown("attackDamage"), (worn.attackDamage ?? 0) + build.attackDamage),
    abilityPower: add(0, power * raisedBy(items, "APAmp")),
    armor: add(grown("armor"), worn.armor),
    magicResist: add(grown("magicResist"), worn.magicResist),
    attackSpeed: {
      base: own.attackSpeed,
      bonus: faster,
      total: own.attackSpeed + own.attackSpeedRatio * faster,
    },
    moveSpeed: { base: own.moveSpeed, bonus: speed - own.moveSpeed, total: speed },
    attackRange: add(own.attackRange, worn.attackRange),
    critDamage: add(own.critDamage, worn.critDamage),
    ...Object.fromEntries(ONLY_FROM_ITEMS.map((stat) => [stat, add(0, worn[stat])])),
    critChance: add(0, Math.min(worn.critChance ?? 0, 1)),
  };
}

const ONLY_FROM_ITEMS = [
  "abilityHaste",
  "lethality",
  "armorPenetrationPercent",
  "magicPenetration",
  "magicPenetrationPercent",
  "lifeSteal",
  "omnivamp",
  "healAndShieldPower",
  "tenacity",
];

/** what formulas call the stats */
const NAMES: Record<string, string> = {
  ap: "abilityPower",
  ad: "attackDamage",
  armor: "armor",
  "magic resist": "magicResist",
  "attack speed": "attackSpeed",
  "move speed": "moveSpeed",
  "crit chance": "critChance",
  "crit damage": "critDamage",
  "ability haste": "abilityHaste",
  health: "health",
  "current health": "health",
  mana: "mana",
  lethality: "lethality",
  "magic penetration": "magicPenetration",
  "magic penetration share": "magicPenetrationPercent",
  "life steal": "lifeSteal",
  tenacity: "tenacity",
  "attack range": "attackRange",
  "heal and shield power": "healAndShieldPower",
};

const ONLY_A_PART = /^(base|bonus) (.+)$/;

/** the stat a formula asks for ("bonus ad"); undefined for what no build has, such as stacks */
export function statIn(stats: Stats, asked: string) {
  const [, part, name] = ONLY_A_PART.exec(asked) ?? [undefined, "total", asked];
  return stats[NAMES[name]]?.[part as keyof Stat];
}

/** a finished item: one that is made of others and is a part of none */
export const isFinished = ({ from, to, priceTotal, categories }: ListedItem) =>
  to.length === 0 &&
  !categories.includes("Boots") &&
  !categories.includes("Consumable") &&
  (from.length > 0 || priceTotal >= LEAST_FINISHED);

/** Arena sells finished items that are made of nothing */
const LEAST_FINISHED = 1600;
