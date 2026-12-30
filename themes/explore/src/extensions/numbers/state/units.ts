import { computed, signal } from "@preact/signals";
import { hasUnits, loadUnits, type Unit, type UnitList } from "../../../lib/league-units.ts";
import { inOrder } from "../../../lib/words.ts";
import { addressOf, type Picks } from "./address.ts";

export const matchesUnit = (unit: Unit, word: string) =>
  [unit.name, unit.englishName, unit.id, unit.key].some((text) =>
    text?.toLowerCase().includes(word),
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

export function createUnits(patch: string, ended: AbortSignal) {
  const file = signal<UnitList>();
  const map = signal("");
  const kind = signal("");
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

  const listed = computed(() =>
    all.value
      .filter(
        (unit) =>
          (!kind.value || kind.value === unit.kind) &&
          (!map.value || unit.maps.includes(Number(map.value))),
      )
      .sort(
        (left, right) =>
          kinds.value.indexOf(left.kind) - kinds.value.indexOf(right.kind) ||
          Number(Boolean(left.mode)) - Number(Boolean(right.mode)) ||
          Number(Boolean(right.camps?.length)) - Number(Boolean(left.camps?.length)) ||
          left.name.localeCompare(right.name, window.CD.lang),
      ),
  );

  async function load() {
    if (!hasUnits(patch)) {
      return false;
    }
    file.value ??= await loadUnits(patch, ended);
    return all.value.length > 0;
  }
  return { all, listed, repeated, kinds, maps, kind, map, load };
}

// A shared drawer link also needs a grid immediately behind it.
export function startUnitDrawer(picks: Picks) {
  if (picks.kind === "units" && picks.key && !history.state?.unitDrawer) {
    const link = location.href;
    history.replaceState(history.state, "", addressOf({ kind: "units" }));
    history.pushState({ ...history.state, unitDrawer: true }, "", link);
  }
}

export function atLevel(stats: Record<string, number>, stat: string, level: number) {
  const base = stats[stat];
  const growth = stats[`${stat}PerLevel`] ?? 0;
  const gain = (level - 1) * growth;
  if (stat === "attackSpeed") {
    return base + ((stats.attackSpeedRatio ?? base) * gain) / 100;
  }
  return base + gain;
}

export const campLink = (patch: string, camp: NonNullable<Unit["camps"]>[number]) =>
  `/${patch}/game/data/maps/mapgeometry/map${camp.map}/?view=map#at=${camp.position.join(",")}&map=map${camp.map}/${encodeURIComponent(camp.version)}`;
