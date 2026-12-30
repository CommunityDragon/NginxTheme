// What is different about a champion, an item, a rune or an augment since an older patch.
import { wordDiff } from "../../../lib/word-diff.ts";
import type { Ability, Augment, Champion, Described, Item, Rune } from "./files";
import { amountOf } from "./names.ts";
import { ATTACK_TIMES, attackTimingOf, TIMES, timingOf } from "./timing.ts";

/** a number or a name that is another one now */
export interface Difference {
  /** "cooldown", "name", a stat ("health"), or "number" for one of a text */
  what: string;
  /** the words around a number of a text, which say what it is */
  words?: string;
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
  /** both texts of the lines the game shows while Shift is down */
  details?: { from: string; to: string };
  /** what was in its place, when that was something else */
  other?: { name: string; text: string };
  /** nothing was in its place */
  isNew?: boolean;
  /** it was there, and is no longer */
  isGone?: boolean;
  /** the shop sells it since then, or no longer does */
  shop?: "in" | "out";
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
export const exact = (value: number) => String(Number(value.toFixed(THOUSANDTHS)));

/** a number per rank, or one when they are all the same; "" for what an ability does not have */
const perRank = (list: number[] = []) =>
  list.some((value) => value > 0) ? [...new Set(list)].map(exact).join("/") : "";

const differing = (rows: Difference[]) => rows.filter(({ from, to }) => from !== to);

/** a text as the page shows it: a number that only a running match knows is a "?" */
export const asShown = (text = "") => text.replace(/@[^@\s]+@/g, "?");

/** spaces and line breaks aside: a patch that only moved those changed nothing */
const isSameText = (from: string, to: string) =>
  from.replace(/\s+/g, "") === to.replace(/\s+/g, "");

/** a text that shares less than this with the new one was about something else */
const ALIKE = 0.4;

function textSince(from: string, to: string): Pick<Since, "text"> & { isOther: boolean } {
  if (isSameText(from, to)) {
    return { isOther: false };
  }
  if (from === "" || to === "") {
    return { text: { from, to }, isOther: false };
  }
  const same = wordDiff(from, to)
    .filter(({ kind }) => kind === "same")
    .reduce((length, { text }) => length + text.length, 0);
  return { text: { from, to }, isOther: same < ALIKE * Math.max(from.length, to.length) };
}

function describedSince(now: Described, then: Described, rows: Difference[]): Since {
  const before = asShown(then.description);
  const { text, isOther } = textSince(before, asShown(now.description));
  if (isOther) {
    return { rows: differing(rows), other: { name: then.name, text: before } };
  }
  const [from, to] = [asShown(then.details), asShown(now.details)];
  return {
    rows: differing([{ what: "name", from: then.name, to: now.name }, ...rows]),
    text,
    details: isSameText(from, to) ? undefined : { from, to },
  };
}

const LISTS = ["cooldown", "recharge", "charges", "range"] as const;

export function abilitySince(now: Ability, then: Ability | undefined): Since {
  if (!then) {
    return { rows: [], isNew: true };
  }
  const [timesThen, times] = [timingOf(then), timingOf(now)];
  return describedSince(now, then, [
    ...LISTS.map((what) => ({ what, from: perRank(then[what]), to: perRank(now[what]) })),
    { what: "cost", from: asShown(then.costText), to: asShown(now.costText) },
    ...TIMES.filter((what) => timesThen[what] && times[what]).map((what) => ({
      what,
      from: perRank(timesThen[what]),
      to: perRank(times[what]),
    })),
  ]);
}

/** an ability and what the same key does in another form */
export const forms = (ability: Ability) => [ability, ...(ability.shapes ?? [])];

/** a champion's base stats */
export const BASE_STATS = [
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

/** a base stat or what a level adds to it, as the page counts it; 0 for what the champion has not */
export function baseStatOf(champion: KnownChampion, stat: string, isPerLevel: boolean) {
  const value = champion.stats[isPerLevel ? `${stat}PerLevel` : stat] ?? 0;
  return isPerLevel && stat === "attackSpeed" ? value : value * (SECONDS[stat] ?? 1);
}

/** what the histories have of a champion too */
export type KnownChampion = Pick<Champion, "stats" | "abilities" | "attack">;

/** attack speed grows by a share */
export const baseStatUnit = (stat: string, isPerLevel: boolean) =>
  stat === "attackSpeed" && isPerLevel ? "%" : "";

function baseStat(champion: KnownChampion, stat: string, isPerLevel: boolean) {
  const value = baseStatOf(champion, stat, isPerLevel);
  return value === 0 ? "" : `${exact(value)}${baseStatUnit(stat, isPerLevel)}`;
}

/** how the basic attack is another one */
function attackRows(now: KnownChampion, then: KnownChampion): Difference[] {
  const [before, today] = [attackTimingOf(then), attackTimingOf(now)];
  return ATTACK_TIMES.flatMap((what) => {
    const [from, to] = [before[what], today[what]];
    return from === undefined || to === undefined ? [] : { what, from: exact(from), to: exact(to) };
  });
}

export const statsSince = (now: KnownChampion, then: KnownChampion) => [
  ...differing(
    BASE_STATS.flatMap((what) =>
      [false, true].map((isPerLevel) => ({
        what,
        isPerLevel,
        from: baseStat(then, what, isPerLevel),
        to: baseStat(now, what, isPerLevel),
      })),
    ),
  ),
  ...differing(attackRows(now, then)),
];

/** what an ability was in an older patch: the same one, or else what its key did */
export function abilityBefore(
  { spell, slot }: Ability,
  now: KnownChampion,
  then: KnownChampion,
): Ability | undefined {
  const old = then.abilities.flatMap(forms);
  const isStillThere = (one: Ability) =>
    now.abilities.flatMap(forms).some((form) => form.spell === one.spell);
  return (
    old.find((one) => one.spell === spell) ??
    old.find((one) => one.slot === slot && !isStillThere(one))
  );
}

/** `then` is the champion in the older patch */
export function championSince(now: Champion, then: Champion, inMode: InMode): ChampionSince {
  const abilities = now.abilities.flatMap(forms).map((form): [string, Since] => {
    const before = abilityBefore(form, now, then);
    return [form.spell, abilitySince(inMode(form), before && inMode(before))];
  });
  return { stats: statsSince(now, then), abilities: new Map(abilities) };
}

/** what it is made of, in any order */
const partsOf = ({ parts = [] }: Item) => [...parts].sort().join(", ");

/** what an item costs, is made of and gives */
function itemRows(now: Item, then: Item): Difference[] {
  const stats = [...new Set([...Object.keys(then.stats), ...Object.keys(now.stats)])];
  const amount = (item: Item, what: string) =>
    item.stats[what] ? amountOf(what, item.stats[what]) : "";
  return [
    { what: "price", from: exact(then.priceTotal), to: exact(now.priceTotal) },
    { what: "parts", from: partsOf(then), to: partsOf(now) },
    ...stats.map((what) => ({ what, from: amount(then, what), to: amount(now, what) })),
  ];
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
  if ("price" in now && "price" in then) {
    const since = describedSince(inMode(now), inMode(then), itemRows(now, then));
    return now.inStore === then.inStore ? since : { ...since, shop: now.inStore ? "in" : "out" };
  }

  const rows =
    "rarity" in now && "rarity" in then
      ? [{ what: "rarity", from: then.rarity, to: now.rarity }]
      : [];
  return describedSince(inMode(now), inMode(then), rows);
}

/** whether nothing about it is different */
export const isSame = ({ rows, text, details, other, isNew, isGone, shop }: Since) =>
  rows.length === 0 && !(text || details || other || isNew || isGone || shop);
