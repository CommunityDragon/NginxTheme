// The units of a patch, from monsters to wards, and what narrows their list down.
import { computed, type ReadonlySignal, signal } from "@preact/signals";
import { folded } from "../../../lib/fold.ts";
import { hasUnits, loadUnits, type Unit, type UnitList } from "../../../lib/league-units.ts";
import { onceByName } from "../../../lib/once-each.ts";
import { hasSearchWord } from "../../../lib/search-words.ts";
import { inOrder } from "../../../lib/words.ts";
import type { Chips } from "./address.ts";

export const matchesUnit = (unit: Unit, word: string) =>
  hasSearchWord(unit.search, word) ||
  [unit.name, unit.englishName, unit.id, unit.key].some((text) =>
    folded(text ?? "").includes(word),
  );

const FIRST = [
  "monster",
  "minion",
  "turret",
  "structure",
  "pet",
  "plant",
  "ward",
  "champion",
  "other",
];

export function createUnits(patch: string, chips: ReadonlySignal<Chips>, ended: AbortSignal) {
  const file = signal<UnitList>();
  const all = computed(() => file.value?.units ?? []);
  const kinds = computed(() =>
    inOrder(
      FIRST,
      all.value.map((unit) => unit.kind),
    ),
  );
  const maps = computed(() => file.value?.maps ?? {});

  const repeated = computed(() => {
    const seen = new Set<string>();
    const names = new Set<string>();
    for (const { name } of all.value) {
      if (seen.has(name)) {
        names.add(name);
      }
      seen.add(name);
    }
    return names;
  });

  const listed = computed(() => {
    const { only, map } = chips.value;
    return all.value
      .filter((unit) => (!only || only === unit.kind) && (!map || unit.maps.includes(Number(map))))
      .sort(
        (left, right) =>
          kinds.value.indexOf(left.kind) - kinds.value.indexOf(right.kind) ||
          Number(Boolean(left.mode)) - Number(Boolean(right.mode)) ||
          Number(Boolean(right.camps?.length)) - Number(Boolean(left.camps?.length)) ||
          left.name.localeCompare(right.name, window.CD.lang),
      );
  });

  const want = onceByName(async (_file: "units") => {
    file.value = await loadUnits(patch, ended);
  });
  /** false for a patch without them */
  async function load() {
    if (!hasUnits(patch)) {
      return false;
    }
    await want("units");
    return all.value.length > 0;
  }
  return { all, listed, repeated, kinds, maps, load };
}

export const campLink = (patch: string, camp: NonNullable<Unit["camps"]>[number]) =>
  `/${patch}/game/data/maps/mapgeometry/map${camp.map}/?view=map#at=${camp.position.join(",")}&map=map${camp.map}/${encodeURIComponent(camp.version)}`;
