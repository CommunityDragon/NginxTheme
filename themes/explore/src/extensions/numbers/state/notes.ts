// What every patch changed about a champion or a thing, as patch notes: a patch at a time, the newest
// first, with the numbers in the texts taken out of them.
import type { Ability } from "./files";
import {
  abilityBefore,
  abilitySince,
  forms,
  isSame,
  type KnownChampion,
  type Since,
  statsSince,
} from "./since.ts";
import { STATS_STEPS, THING_STEPS, type Thing, thingSteps, type Version } from "./steps.ts";
import { follow, type TextChange, wordsAround } from "./text-numbers.ts";

/** something a patch changed */
export interface Note {
  /** an ability's key ("q"), STATS_STEPS, THING_STEPS, or WHOLE for a new champion */
  part: string;
  /** the ability as it was from then on, or before it went */
  ability?: Ability;
  /** the ability it is today, by its name in the files; none when that is another one */
  today?: string;
  since: Since;
  /** texts that say the same numbers in other words */
  reworded: TextChange[];
}

/** a patch and all it changed */
export interface PatchNotes {
  patch: string;
  notes: Note[];
}

/** the part of a champion that is all of it */
export const WHOLE = "whole";

export const partOf = ({ slot }: Ability) => slot.toLowerCase();

/** a text's numbers as rows; what is left of the text when more than those is different */
function takenApart(change: TextChange | undefined) {
  if (!change || change.from === "" || change.to === "") {
    return { rows: [], left: change, isReworded: false };
  }
  const { before, old, now, isReworded } = follow(change);
  const rows = [...before]
    .filter(([today, was]) => today.text !== was.text)
    .map(([today, was]) => ({
      what: "number",
      words: wordsAround(change.to, today),
      from: `${was.text}${was.unit}`,
      to: `${today.text}${today.unit}`,
    }));
  const isAllKnown = before.size === old.length && before.size === now.length;
  return { rows, left: isReworded ? change : undefined, isReworded: isReworded && isAllKnown };
}

/** the numbers of the texts beside the others, and the texts that are only worded differently apart */
export function noteOf(part: string, since: Since, ability?: Ability): Note {
  const texts = [takenApart(since.text), takenApart(since.details)];
  const [text, details] = texts.map(({ left, isReworded }) => (isReworded ? undefined : left));
  return {
    part,
    ability,
    since: { ...since, rows: [...since.rows, ...texts.flatMap(({ rows }) => rows)], text, details },
    reworded: texts.flatMap(({ left, isReworded }) => (left && isReworded ? left : [])),
  };
}

const SLOTS = ["p", "q", "w", "e", "r"];

/** what a patch did to the abilities: those it has, and those that are gone */
function abilityNotes(now: KnownChampion, then: KnownChampion, today: Map<string, string>) {
  const kept = new Set<Ability>();
  const before = new Map<string, string>();
  const notes = now.abilities.flatMap(forms).map((form) => {
    const old = abilityBefore(form, now, then);
    const since = abilitySince(form, old);
    if (old) {
      kept.add(old);
    }
    if (old && !(since.other && old.spell !== form.spell)) {
      before.set(old.spell, today.get(form.spell) ?? "");
    }
    return { ...noteOf(partOf(form), since, form), today: today.get(form.spell) };
  });

  const gone = then.abilities
    .flatMap(forms)
    .filter((form) => !kept.has(form))
    .map((form) => noteOf(partOf(form), { rows: [], isGone: true }, form));
  const isChanged = ({ since, reworded }: Note) => !isSame(since) || reworded.length > 0;
  const all = [...notes.filter(isChanged), ...gone];
  all.sort((one, other) => SLOTS.indexOf(one.part) - SLOTS.indexOf(other.part));
  return { notes: all, before };
}

/** `versions` has the newest first, `first` is the oldest patch there are files of */
export function championNotes(versions: Version<KnownChampion>[], first: string): PatchNotes[] {
  const known = versions.flatMap(({ patch, data }) => (data ? { patch, data } : []));
  if (known.length === 0) {
    return [];
  }
  let today = new Map(known[0].data.abilities.flatMap(forms).map(({ spell }) => [spell, spell]));

  const all = known.slice(0, -1).map(({ patch, data }, index): PatchNotes => {
    const then = known[index + 1].data;
    const { notes, before } = abilityNotes(data, then, today);
    today = before;
    const rows = statsSince(data, then);
    return { patch, notes: rows.length > 0 ? [noteOf(STATS_STEPS, { rows }), ...notes] : notes };
  });

  const oldest = known[known.length - 1].patch;
  const start = { patch: oldest, notes: [noteOf(WHOLE, { rows: [], isNew: true })] };
  return [...all, ...(oldest === first ? [] : [start])].filter(({ notes }) => notes.length > 0);
}

/** the same for an item, a rune or an augment */
export const thingNotes = (versions: Version<Thing>[], first: string): PatchNotes[] =>
  (thingSteps(versions, first).get(THING_STEPS) ?? []).map(({ patch, since }) => ({
    patch,
    notes: [noteOf(THING_STEPS, since)],
  }));

/** what is about one part, "" for all */
export const notesAbout = (all: PatchNotes[], part: string) =>
  part === ""
    ? all
    : all
        .map(({ patch, notes }) => ({
          patch,
          notes: notes.filter((note) => note.part === part || note.part === WHOLE),
        }))
        .filter(({ notes }) => notes.length > 0);

/** the first patches of a year have its number: 16.1 came in January 2026 */
const YEAR_ZERO = 2010;

/** the year a patch is of; none for the test server */
export const yearOf = (patch: string) => {
  const season = Number.parseInt(patch, 10);
  return Number.isNaN(season) ? undefined : YEAR_ZERO + season;
};
