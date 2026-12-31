// The numbers of the table of all champions: what each has at a level, without items (state/stats.ts).
import { asWritten, written } from "../../../lib/amounts.ts";
import type { ListedChampion } from "../../../lib/champion-list";
import type { Translate } from "../../../lib/dict";
import type { NumberColumn, TableThing } from "../../../lib/number-table.ts";
import { smallPicture } from "../../../lib/small-picture.ts";
import { inOrder } from "../../../lib/words.ts";
import { NO_BUILD } from "./address.ts";
import type { ListedStats } from "./files";
import { amountOf, inFiveSeconds, statName } from "./names.ts";
import { grownTo, statsOf } from "./stats.ts";

/** a champion at a level */
export interface ChampionRow extends TableThing {
  /** by the stat, as exact as the table writes them; null for one the champion does not have */
  values: Record<string, number | null>;
  /** "Energy", for one that has something else than most */
  resource?: string;
}

/** what an attack with nothing else does, every second */
const PER_SECOND = "damagePerSecond";

/** in the order of the game's own panel; what the files have besides comes after them */
const ORDER = [
  "health",
  "healthRegen",
  "mana",
  "manaRegen",
  "attackDamage",
  "attackSpeed",
  PER_SECOND,
  "armor",
  "magicResist",
  "attackRange",
  "moveSpeed",
];

const REGEN = ["healthRegen", "manaRegen"];
const RESOURCE = ["mana", "manaRegen"];

/** what the attack speed is worked out with, and how much a stat grows: they are in the others */
const IN_OTHERS = /^attackSpeedRatio$|PerLevel$/;

const SPEED_DIGITS = 2;

/** as exact as the page of a champion has it */
function exact(stat: string, value: number) {
  if (stat === "attackSpeed") {
    return Number(value.toFixed(SPEED_DIGITS));
  }
  if (REGEN.includes(stat)) {
    return asWritten(inFiveSeconds(value));
  }
  return ORDER.includes(stat) ? Math.round(value) : value;
}

/** every number of a champion at a level */
function valuesAt({ stats: own }: ListedStats, level: number) {
  const stats = statsOf({ stats: own }, { ...NO_BUILD, level }, []);
  const values: Record<string, number | null> = {};
  for (const stat of Object.keys(own).filter((one) => !IN_OTHERS.test(one))) {
    const value = ORDER.includes(stat) ? stats[stat].total : grownTo({ stats: own }, stat, level);
    values[stat] = exact(stat, value);
  }
  values[PER_SECOND] = Math.round(stats.attackDamage.total * stats.attackSpeed.total);
  if (!own.manaRegen) {
    // what fills in a fight, such as fury, says nothing about how long a champion can go on
    values.mana = null;
  }
  return values;
}

/** what most champions use for their abilities: "Mana", as the files call it */
function usualResource(champions: ListedStats[]) {
  const counts = new Map<string, number>();
  for (const { resource, stats } of champions) {
    if (resource && stats.manaRegen) {
      counts.set(resource, (counts.get(resource) ?? 0) + 1);
    }
  }
  const [[usual] = [""]] = [...counts].sort(([, one], [, other]) => other - one);
  return usual;
}

/** the champions of the list that the files have numbers of */
export function championRows(
  { champions, lang }: { champions: ListedChampion[]; lang?: string },
  listed: Map<string, ListedStats>,
  level: number,
): ChampionRow[] {
  const usual = usualResource([...listed.values()]);
  return champions.flatMap(({ key, name, icon }) => {
    const own = listed.get(key);
    if (!own) {
      return [];
    }
    const { resource } = own;
    return {
      key,
      name,
      lang,
      picture: smallPicture(icon, 80),
      pictureLarge: smallPicture(icon, 160),
      values: valuesAt(own, level),
      resource: own.stats.manaRegen && resource !== usual ? resource : undefined,
    };
  });
}

/** a column for every stat that the champions have; a new one shows by itself */
export function championColumns(rows: ChampionRow[], t: Translate): NumberColumn<ChampionRow>[] {
  const stats = inOrder(
    ORDER,
    rows.flatMap(({ values }) => Object.keys(values)),
  );
  return stats.map((stat) => ({
    id: stat,
    name: statName(stat, t),
    read: ({ values }) => values[stat] ?? null,
    write: (value) => textOf(stat, value),
    ...(RESOURCE.includes(stat) && {
      about: ({ resource }: ChampionRow) => resource,
      isAlike: (some: ChampionRow[]) => new Set(some.map(({ resource }) => resource)).size === 1,
    }),
  }));
}

function textOf(stat: string, value: number) {
  if (stat === "attackSpeed") {
    return value.toFixed(SPEED_DIGITS);
  }
  return ORDER.includes(stat) ? written(value) : amountOf(stat, value);
}
