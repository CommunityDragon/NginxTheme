// What is different about a champion, an item, a rune or an augment since an older patch.
import { wordDiff } from "../../../lib/word-diff.ts";
import type { Ability, Augment, Champion, Described, Item, Rune } from "./files";
import { amountOf } from "./names.ts";

/** a number that is another one now */
export interface Difference {
  /** "cooldown", or a stat: "health" */
  what: string;
  /** it is what a champion gains of the stat with a level */
  isPerLevel?: boolean;
  /** "" when there was none */
  from: string;
  to: string;
}

/** what is different about one thing */
export interface Since {
  rows: Difference[];
  /** both texts, when they are not the same */
  text?: { from: string; to: string };
  /** what was in its place, when that was something else */
  other?: { name: string; text: string };
  /** nothing was in its place */
  isNew?: boolean;
}

/** the whole champion: its base stats, and each form of an ability by its name in the files */
export interface ChampionSince {
  stats: Difference[];
  abilities: Map<string, Since>;
}

/** the thing as it is in the picked game mode */
type InMode = <T extends Described>(thing: T) => T;

const THOUSANDTHS = 3;

/** without rounding a difference away: 104.5 */
const exact = (value: number) => String(Number(value.toFixed(THOUSANDTHS)));

/** a number per rank, or one when they are all the same; "" for what an ability does not have */
const perRank = (list: number[] = []) =>
  list.some((value) => value > 0) ? [...new Set(list)].map(exact).join("/") : "";

const differing = (rows: Difference[]) => rows.filter(({ from, to }) => from !== to);

/** a text that shares less than this with the new one was about something else */
const ALIKE = 0.4;

function textSince(from: string, to: string): Pick<Since, "text"> & { isOther: boolean } {
  if (from === to) {
    return { isOther: false };
  }
  const same = wordDiff(from, to)
    .filter(({ kind }) => kind === "same")
    .reduce((length, { text }) => length + text.length, 0);
  return { text: { from, to }, isOther: same < ALIKE * Math.max(from.length, to.length) };
}

function describedSince(now: Described, then: Described, rows: Difference[]): Since {
  const { text, isOther } = textSince(then.description, now.description);
  if (isOther) {
    return { rows: differing(rows), other: { name: then.name, text: then.description } };
  }
  return { rows: differing(rows), text };
}

const LISTS = ["cooldown", "recharge", "charges", "range"] as const;

function abilitySince(now: Ability, then: Ability | undefined): Since {
  if (!then) {
    return { rows: [], isNew: true };
  }
  return describedSince(now, then, [
    ...LISTS.map((what) => ({ what, from: perRank(then[what]), to: perRank(now[what]) })),
    { what: "cost", from: then.costText ?? "", to: now.costText ?? "" },
  ]);
}

/** an ability and what the same key does in another form */
const forms = (ability: Ability) => [ability, ...(ability.shapes ?? [])];

const STATS = [
  "health",
  "healthRegen",
  "mana",
  "manaRegen",
  "attackDamage",
  "attackSpeed",
  "armor",
  "magicResist",
  "moveSpeed",
  "attackRange",
];

/** the game counts these per 5 seconds, its files per second */
const SECONDS: Record<string, number> = { healthRegen: 5, manaRegen: 5 };

function baseStat(champion: Champion, stat: string, isPerLevel: boolean) {
  const value = champion.stats[isPerLevel ? `${stat}PerLevel` : stat] ?? 0;
  if (value === 0) {
    return "";
  }
  // attack speed grows by a share
  return stat === "attackSpeed" && isPerLevel
    ? `${exact(value)}%`
    : exact(value * (SECONDS[stat] ?? 1));
}

/** `then` is the champion in the older patch */
export function championSince(now: Champion, then: Champion, inMode: InMode): ChampionSince {
  const old = then.abilities.flatMap(forms).map(inMode);
  const known = new Set(now.abilities.flatMap(forms).map(({ spell }) => spell));
  /** the same ability, or else the one its key had before */
  const before = ({ spell, slot }: Ability) =>
    old.find((one) => one.spell === spell) ??
    old.find((one) => one.slot === slot && !known.has(one.spell));

  const stats = STATS.flatMap((what) =>
    [false, true].map((isPerLevel) => ({
      what,
      isPerLevel,
      from: baseStat(then, what, isPerLevel),
      to: baseStat(now, what, isPerLevel),
    })),
  );
  const abilities = now.abilities
    .flatMap(forms)
    .map((form): [string, Since] => [form.spell, abilitySince(inMode(form), before(form))]);
  return { stats: differing(stats), abilities: new Map(abilities) };
}

/** `then` is the thing in the older patch, undefined when it did not have it */
export function thingSince(
  now: Item | Rune | Augment,
  then: Item | Rune | Augment | undefined,
  inMode: InMode,
): Since {
  if (!then) {
    return { rows: [], isNew: true };
  }
  const rows: Difference[] = [];
  if ("price" in now && "price" in then) {
    rows.push({ what: "price", from: exact(then.priceTotal), to: exact(now.priceTotal) });
    for (const what of new Set([...Object.keys(then.stats), ...Object.keys(now.stats)])) {
      const amount = (stats: Record<string, number>) =>
        stats[what] ? amountOf(what, stats[what]) : "";
      rows.push({ what, from: amount(then.stats), to: amount(now.stats) });
    }
  }
  return describedSince(inMode(now), inMode(then), rows);
}

/** whether nothing about it is different */
export const isSame = ({ rows, text, other, isNew }: Since) =>
  rows.length === 0 && !text && !other && !isNew;
