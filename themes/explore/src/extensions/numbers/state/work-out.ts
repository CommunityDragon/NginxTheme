// What a formula comes to for a rank, a level and a champion's stats.
import type { Formula, Numbers, Part } from "./files";

/** what an ability or an item is worked out for */
export interface Wearer {
  /** counted from 1 */
  rank: number;
  ranks: number;
  level: number;
  /** what the champion has of a stat, by the formulas' name for it: "bonus ad" */
  has: (stat: string) => number;
}

/** the number in a list with one per rank, or one for all */
export const atRank = (list: number[], rank: number) => list[Math.min(rank, list.length) - 1] ?? 0;

/** the game leaves what an ability does not have at 0 */
export const has = (list?: number[]): list is number[] => list?.some((value) => value > 0) === true;

/** as short as a sword or as far as the whole map says nothing */
const SHORTEST_RANGE = 150;
const FARTHEST_RANGE = 19000;

export const isTelling = (range?: number[]): range is number[] =>
  has(range) && range[0] > SHORTEST_RANGE && range[0] < FARTHEST_RANGE;

function numberOf({ values, levels, ranksAndLevels }: Part, { rank, level }: Wearer) {
  if (ranksAndLevels) {
    return atRank(ranksAndLevels[Math.min(rank, ranksAndLevels.length) - 1] ?? [], level);
  }
  return levels ? atRank(levels, level) : atRank(values ?? [], rank);
}

/** the stats a part is multiplied with: "ad*crit chance" is both */
export const statsIn = ({ by: stats = "" }: Part) => stats.split("*").filter(Boolean);

const workedOut = (formula: Formula, wearer: Wearer) =>
  formula.parts.reduce(
    (sum, part) =>
      sum +
      statsIn(part).reduce((product, stat) => product * wearer.has(stat), numberOf(part, wearer)),
    0,
  );

/** whether a formula comes to something else at another level or with other stats */
const isChanging = ({ parts }: Formula) =>
  parts.some(({ by: stats, levels, ranksAndLevels }) => Boolean(stats || levels || ranksAndLevels));

/** what a formula comes to; undefined for a number that only goes by rank, which its text says */
export function resultOf(name: string, { formulas }: Numbers, wearer: Wearer) {
  const formula = formulas?.[name];
  return formula && isChanging(formula) ? workedOut(formula, wearer) : undefined;
}

const HASTE_PER_CAST = 100;

/** a cooldown with ability haste: 100 is twice as many casts */
export const hastened = (cooldown: number, haste: number) =>
  (cooldown * HASTE_PER_CAST) / (HASTE_PER_CAST + haste);

/** ranks that come with a champion's level: 6, 11 and 16 for the ultimate */
const ULTIMATE = "R";
const ULTIMATE_LEVELS = [6, 11, 16];
const LEVELS_PER_RANK = 2;

/** the highest rank an ability can have at a level */
export function highestRank(slot: string, ranks: number, level: number) {
  const reached =
    slot === ULTIMATE && ranks <= ULTIMATE_LEVELS.length
      ? ULTIMATE_LEVELS.filter((one) => one <= level).length
      : Math.ceil(level / LEVELS_PER_RANK);
  return Math.min(Math.max(reached, 1), ranks);
}
