// The history page of a champion or a thing: what every patch changed, narrowed down to a part of it, and
// the number whose line shows.
import { computed, type ReadonlySignal } from "@preact/signals";
import { byVersion, TEST_SERVER } from "../../../lib/versions.ts";
import type { Picks } from "./address";
import { heldValues, patchesFrom } from "./chart.ts";
import type { Champion } from "./files";
import type { History } from "./history";
import { championNotes, notesAbout, type PatchNotes, thingNotes, yearOf } from "./notes.ts";
import type { Older } from "./older";
import { championSeries, changesOf, ranksOf, type Series, thingSeries } from "./series.ts";
import type { Thing, Version } from "./steps";

export type Story = ReturnType<typeof createStory>;

/** the notes of a year; none for those of the test server */
export interface Year {
  year?: number;
  patches: PatchNotes[];
}

/** a number that a text says is what most people look for; a stat comes last */
const weightOf = ({ what, part }: Series) => (what === "number" ? 2 : Number(part !== "stats"));

/** the one that changed most often */
export const mostChanged = (all: Series[]) =>
  [...all].sort(
    (one, other) =>
      changesOf(other, ranksOf(other)) - changesOf(one, ranksOf(one)) ||
      weightOf(other) - weightOf(one),
  )[0];

/** only what came after a patch, which is then the oldest that is known */
export function versionsSince<T>(versions: Version<T>[], first: string, since: string) {
  if (since === "") {
    return { versions, first };
  }
  const newer = versions.filter(
    ({ patch }) => patch === TEST_SERVER || byVersion(patch, since) > 0,
  );
  const then = versions[newer.length];
  return then
    ? { versions: [...newer, { ...then, patch: since }], first: since }
    : { versions: newer, first };
}

/** everything is worked out only while the page shows it */
export function createStory(history: History, older: Older, picks: ReadonlySignal<Picks>) {
  const known = computed(() => {
    const { first = "", isChampion = false } = history.loaded.value ?? {};
    return { ...versionsSince(history.versions.value, first, picks.value.since), isChampion };
  });

  const allNotes = computed(() => {
    const { versions, first, isChampion } = known.value;
    if (versions.length === 0) {
      return [];
    }
    return isChampion
      ? championNotes(versions as Version<Champion>[], first)
      : thingNotes(versions as Version<Thing>[], first);
  });
  const allSeries = computed(() => {
    const { versions, isChampion } = known.value;
    return isChampion
      ? championSeries(versions as Version<Champion>[])
      : thingSeries(versions as Version<Thing>[]);
  });

  const allYears = computed(() => [
    ...new Set(
      allNotes.value.map(({ patch }) => yearOf(patch)).filter((year) => year !== undefined),
    ),
  ]);
  /** what the page lists, by year */
  const years = computed(() => {
    const groups: Year[] = [];
    for (const notes of notesAbout(allNotes.value, picks.value.part)) {
      const year = yearOf(notes.patch);
      const last = groups.at(-1);
      if (last && last.year === year) {
        last.patches.push(notes);
      } else {
        groups.push({ year, patches: [notes] });
      }
    }
    return groups;
  });

  /** the numbers to choose from */
  const series = computed(() => {
    const { part } = picks.value;
    return allSeries.value.filter((one) => part === "" || one.part === part);
  });
  const shown = computed(
    () => series.value.find(({ id }) => id === picks.value.number) ?? mostChanged(series.value),
  );
  const ranks = computed(() => (shown.value ? ranksOf(shown.value) : 1));
  const rank = computed(() => Math.min(picks.value.rank || ranks.value, ranks.value));

  /** the patches along the line, the oldest first; none before both are known */
  const patches = computed(() => {
    const { versions } = known.value;
    if (!older.isListed.value || versions.length === 0) {
      return [];
    }
    const all = versions.map(({ patch }) => patch);
    const newest = older.versionInUse.value || all[0];
    return patchesFrom(all[all.length - 1], newest, older.versions.value, all);
  });
  const held = computed(() =>
    shown.value ? heldValues(shown.value, patches.value, rank.value) : [],
  );

  return { known, allYears, years, series, shown, ranks, rank, patches, held };
}
