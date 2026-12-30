// Every number of a champion or a thing through the patches: a champion's stats, an ability's cooldown,
// what an item costs, and the numbers in the texts, which are followed back from today's text.
import type { Ability, Described } from "./files";
import { measureOf } from "./names.ts";
import { partOf } from "./notes.ts";
import {
  abilityBefore,
  abilitySince,
  asShown,
  BASE_STATS,
  baseStatOf,
  baseStatUnit,
  exact,
  forms,
  type KnownChampion,
  thingSince,
} from "./since.ts";
import { STATS_STEPS, THING_STEPS, type Thing, type Version } from "./steps.ts";
import { follow, isNear, numbersIn, type TextNumber, wordsAround } from "./text-numbers.ts";
import { ATTACK_TIMES, attackTimingOf, TIMES, timingOf } from "./timing.ts";
import { atRank, has, isTelling } from "./work-out.ts";

/** what a number was from a patch on: per rank, or one for all; none while there was no such number */
export interface Point {
  patch: string;
  values?: number[];
}

/** one number through the patches */
export interface Series {
  /** as the page's address has it: "stats.health", "q.cooldown", "q.text2" */
  id: string;
  /** an ability's key, STATS_STEPS or THING_STEPS */
  part: string;
  /** whose number it is; none for a stat */
  owner?: string;
  /** a further form of an ability, which has the same key */
  isForm?: boolean;
  /** "cooldown", "health", "price", or "number" for one of a text */
  what: string;
  isPerLevel?: boolean;
  /** the words around a number of a text */
  words?: string;
  unit: string;
  /** the oldest first */
  points: Point[];
  /** why there is nothing from before, when that is known: it was new then, or something else */
  start?: "added" | "rebuilt";
}

/** the highest number of ranks it ever had */
export const ranksOf = ({ points }: Series) =>
  Math.max(1, ...points.map(({ values = [] }) => values.length));

/** how many patches changed it, at a rank */
export function changesOf({ points }: Series, rank: number) {
  const known = points.flatMap(({ values }) => (values ? atRank(values, rank) : []));
  return known.filter((value, index) => index > 0 && value !== known[index - 1]).length;
}

/** only where the numbers are other ones */
const withoutRepeats = (points: Point[]) =>
  points.filter(
    ({ values }, index) => index === 0 || String(values) !== String(points[index - 1].values),
  );

/** without the time before there was such a number */
function trimmed(points: Point[]) {
  const first = points.findIndex(({ values }) => values !== undefined);
  return first < 0 ? [] : withoutRepeats(points.slice(first));
}

/** what something was in each patch, the newest first */
type Past<T> = { patch: string; data: T }[];

/** a number that has a name in the files */
const named = <T>(
  past: Past<T>,
  about: Omit<Series, "points">,
  read: (data: T) => number[] | undefined,
) => ({
  ...about,
  points: trimmed(
    past
      .map(({ patch, data }) => ({
        patch,
        values: read(data)?.map((value) => Number(exact(value))),
      }))
      .reverse(),
  ),
});

type Texts = Pick<Described, "description" | "details">;

/** the numbers of today's text, each followed back until a patch said something else there */
function inText(
  past: Past<Texts>,
  about: Omit<Series, "points" | "what" | "unit">,
  field: keyof Texts,
) {
  const textOf = ({ data }: Past<Texts>[number]) => asShown(data[field]);
  const today = textOf(past[0]);
  const followed = numbersIn(today).map((number) => ({
    number,
    at: number as TextNumber | undefined,
    points: [{ patch: past[0].patch, values: number.values }] as Point[],
  }));

  past.slice(1).forEach((version, index) => {
    const change = { from: textOf(version), to: textOf(past[index]) };
    const before = change.from === change.to ? undefined : follow(change);
    for (const one of followed.filter(({ at }) => at)) {
      const same = before?.now.find(({ start }) => start === one.at?.start);
      one.at = before ? same && before.before.get(same) : one.at;
      if (one.at) {
        one.points.unshift({ patch: version.patch, values: one.at.values });
      }
    }
  });

  const place = field === "details" ? "details" : "text";
  return followed.map(
    ({ number, points }, index): Series => ({
      ...about,
      id: `${about.id}.${place}${index + 1}`,
      what: "number",
      words: wordsAround(today, number),
      unit: number.unit,
      points: withoutRepeats(points),
    }),
  );
}

/** the numbers that moved, and only one of those that always moved together */
function telling(all: Series[]) {
  const seen = new Set<string>();
  return all.filter(({ points }) => {
    const story = JSON.stringify(points);
    const isNew = points.length > 1 && !seen.has(story);
    seen.add(story);
    return isNew;
  });
}

/** an ability back to where it began: when it came, or when it was another one */
function pastOf(ability: Ability, known: Past<KnownChampion>) {
  const past: Past<Ability> = [{ patch: known[0].patch, data: ability }];
  /** how many of them have a text about the same thing */
  let sameText = 0;
  for (let i = 1; i < known.length; i += 1) {
    const form = past[i - 1].data;
    const before = abilityBefore(form, known[i - 1].data, known[i].data);
    const isOther = before !== undefined && abilitySince(form, before).other !== undefined;
    if (isOther || !before) {
      sameText ||= past.length;
    }
    if (!before || (isOther && before.spell !== form.spell)) {
      return { past, sameText, start: before ? ("rebuilt" as const) : ("added" as const) };
    }
    past.push({ patch: known[i].patch, data: before });
  }
  return { past, sameText: sameText || past.length, start: undefined };
}

const FACTS = ["cooldown", "recharge", "charges", "cost", "range"] as const;

function abilitySeries(form: Ability, index: number, isForm: boolean, known: Past<KnownChampion>) {
  const { past, sameText, start } = pastOf(form, known);
  const part = partOf(form);
  const id = isForm ? `${part}${index}` : part;
  const about = { part, owner: form.name, isForm, start };
  const facts = FACTS.map((what) =>
    named(past, { ...about, id: `${id}.${what}`, what, unit: "" }, (data) => {
      const list = data[what];
      return (what === "range" ? isTelling(list) : has(list)) ? list : undefined;
    }),
  );

  const times = TIMES.map((what) => {
    const saying = past.filter(({ data }) => timingOf(data)[what]);
    // one that was never more than nothing is no number to show
    const isAny = saying.some(({ data }) => has(timingOf(data)[what]));
    const timed = { ...about, id: `${id}.${what}`, what, unit: "" };
    return named(isAny ? saying : [], timed, (data) => timingOf(data)[what]);
  });

  const texts = past.slice(0, sameText);
  // a text that began later than the ability does not say when that came
  const ofText = { ...about, id, start: texts.length === past.length ? start : undefined };
  return [
    ...[...facts, ...times].filter(({ points }) => points.length > 0),
    ...telling([...inText(texts, ofText, "description"), ...inText(texts, ofText, "details")]),
  ];
}

/** `versions` has the newest first */
export function championSeries(versions: Version<KnownChampion>[]): Series[] {
  const known = versions.flatMap(({ patch, data }) => (data ? { patch, data } : []));
  if (known.length === 0) {
    return [];
  }
  const stats = BASE_STATS.flatMap((what) =>
    [false, true].map((isPerLevel) => {
      const id = `${STATS_STEPS}.${what}${isPerLevel ? "PerLevel" : ""}`;
      const unit = baseStatUnit(what, isPerLevel);
      return named(known, { id, part: STATS_STEPS, what, isPerLevel, unit }, (champion) => {
        const value = baseStatOf(champion, what, isPerLevel);
        return value === 0 ? undefined : [value];
      });
    }),
  ).filter(({ points }) => points.length > 0);

  const attack = ATTACK_TIMES.map((what) => {
    const saying = known.filter(({ data }) => attackTimingOf(data)[what] !== undefined);
    const about = { id: `${STATS_STEPS}.${what}`, part: STATS_STEPS, what, unit: "" };
    return named(saying, about, (champion) => [attackTimingOf(champion)[what] ?? 0]);
  }).filter(({ points }) => points.length > 0);

  const abilities = known[0].data.abilities.flatMap((ability) =>
    forms(ability).flatMap((form, index) => abilitySeries(form, index + 1, index > 0, known)),
  );
  return [...stats, ...attack, ...abilities];
}

/** the versions of a thing whose text is about what the newest one is about */
function sameText(past: Past<Thing>) {
  const other = past.findIndex(
    ({ data }, index) =>
      index > 0 && thingSince(past[index - 1].data, data, (thing) => thing).other !== undefined,
  );
  return other < 0 ? past : past.slice(0, other);
}

/** the same for an item, a rune or an augment; there is a gap while the game did not have it */
export function thingSeries(versions: Version<Thing>[]): Series[] {
  const known = versions.flatMap(({ patch, data }) => (data ? { patch, data } : []));
  if (known.length === 0) {
    return [];
  }
  const about = { part: THING_STEPS, id: THING_STEPS };
  const statsOf = (data: Thing | null) => (data && "stats" in data ? data.stats : {});
  const priceOf = (data: Thing | null) =>
    data && "priceTotal" in data && data.priceTotal > 0 ? [data.priceTotal] : undefined;

  const stats = [...new Set(known.flatMap(({ data }) => Object.keys(statsOf(data))))].map(
    (what) => {
      const today = known.map(({ data }) => statsOf(data)[what]).find(Boolean) ?? 0;
      const { unit, times } = measureOf(what, today);
      return named(versions, { ...about, id: `${about.id}.${what}`, what, unit }, (data) => {
        const value = statsOf(data)[what];
        return value && isNear(value, today) ? [value * times] : undefined;
      });
    },
  );
  const price = named(
    versions,
    { ...about, id: `${about.id}.price`, what: "price", unit: "" },
    priceOf,
  );

  return [
    ...[price, ...stats].filter(({ points }) => points.length > 0),
    ...telling([
      ...thingTexts(versions, about, "description"),
      ...thingTexts(versions, about, "details"),
    ]),
  ];
}

/** the numbers of the newest text, through the patches that had the thing without a gap */
function thingTexts(
  versions: Version<Thing>[],
  about: { part: string; id: string },
  field: keyof Texts,
) {
  const newest = versions.findIndex(({ data }) => data !== null);
  const known: Past<Thing> = [];
  for (const { patch, data } of versions.slice(newest)) {
    if (data === null) {
      break;
    }
    known.push({ patch, data });
  }
  const all = inText(sameText(known), about, field);
  return newest === 0
    ? all
    : all.map((one) => ({
        ...one,
        points: [...one.points, { patch: versions[newest - 1].patch }],
      }));
}
