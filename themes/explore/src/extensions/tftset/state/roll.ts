// What a visitor looks for a champion with: the level, how many copies are gone and the gold for new shops.
// The address has it: &level=8&taken=3&others=20&gold=50.
import { addressWords } from "../../../lib/page-address.ts";
import type { Pool } from "./chances.ts";
import type { Champion } from "./files.ts";
import { copiesOfRivals, fullPool, type Rules, rerollPriceOf } from "./rules.ts";

export interface Roll {
  level: number;
  /** copies of the champion that players have, the visitor too */
  taken: number;
  /** copies of the other champions of its cost that players have */
  others: number;
  /** for new shops only */
  gold: number;
}

/** what a number of it can be, and how far a press on plus or minus goes */
export interface Limits {
  least: number;
  most: number;
  step: number;
}

export type RollLimits = Record<keyof Roll, Limits>;

/** the level most players look for a champion at, with what they have saved for it */
export const FIRST_ROLL: Roll = { level: 8, taken: 0, others: 0, gold: 50 };

/** for another champion the copies are counted anew */
export const NOTHING_GONE = { taken: 0, others: 0 };

/** nobody saves more in a match */
const MOST_GOLD = 300;

/** a whole number within the limits */
export const within = (value: number, { least, most }: Limits) =>
  Math.min(Math.max(Math.trunc(value) || 0, least), most);

/** the next number on the way up or down: 3 goes to 5 and 0 when a step is 5 */
export function stepped(value: number, direction: 1 | -1, limits: Limits) {
  const { step } = limits;
  const next =
    direction > 0 ? (Math.floor(value / step) + 1) * step : (Math.ceil(value / step) - 1) * step;
  return within(next, limits);
}

/** what the numbers can be for a champion; for none, as if all of its cost were gone */
export function limitsFor(rules: Rules, champion: Champion | undefined, champions: Champion[]) {
  const levels = rules.levels.map(({ level }) => level);
  const others = champion ? copiesOfRivals(champion, champions) : 0;
  return {
    level: { least: Math.min(...levels), most: Math.max(...levels), step: 1 },
    taken: { least: 0, most: champion?.copies ?? 0, step: 1 },
    others: { least: 0, most: others, step: 5 },
    gold: { least: 0, most: MOST_GOLD, step: 10 },
  } satisfies RollLimits;
}

/** the numbers that are possible: an address can be typed by hand */
export const possible = (roll: Roll, limits: RollLimits): Roll => ({
  level: within(roll.level, limits.level),
  taken: within(roll.taken, limits.taken),
  others: within(roll.others, limits.others),
  gold: within(roll.gold, limits.gold),
});

/** how many new shops the gold is good for */
export const shopsFor = ({ gold }: Roll, rules: Rules) => Math.floor(gold / rerollPriceOf(rules));

/** what a slot of the shop is filled from when so many copies are gone */
export function poolOf(
  { level, taken, others }: Roll,
  champion: Champion,
  { rules, champions }: { rules: Rules; champions: Champion[] },
): Pool | undefined {
  const row = rules.levels.find((one) => one.level === level);
  if (!row) {
    return undefined;
  }
  const full = fullPool(champion, champions, row);
  return { ...full, copies: full.copies - taken, others: full.others - others };
}

const NAMES = Object.keys(FIRST_ROLL) as (keyof Roll)[];

/** what the page's address says of it */
export function rollInAddress(): Roll {
  const params = addressWords();
  const roll = { ...FIRST_ROLL };
  for (const name of NAMES) {
    const said = params.get(name);
    if (said) {
      roll[name] = Number(said) || 0;
    }
  }
  return roll;
}

/** the part of the address for it: only what is not as it starts */
export const rollParams = (roll: Roll) =>
  NAMES.filter((name) => roll[name] !== FIRST_ROLL[name]).map((name) => [name, String(roll[name])]);
