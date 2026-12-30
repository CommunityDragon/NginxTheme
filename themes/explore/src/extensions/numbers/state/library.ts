// The lists of a patch: champions, items, runes and augments, each loaded when something needs it.
import { computed, signal } from "@preact/signals";
import { type ChampionList, isOwnChampion, loadChampionList } from "../../../lib/champion-list";
import { onceEach } from "../../../lib/once-each";
import type { Kind } from "./address";
import {
  type Augment,
  type Item,
  type Lane,
  loadAugments,
  loadItems,
  loadLanes,
  loadRunes,
  type Rune,
} from "./files";

export type Library = ReturnType<typeof createLibrary>;

/** the lists as signals, empty until they are there */
export function createLibrary(patch: string, ended: AbortSignal) {
  const champions = signal<ChampionList>({ champions: [] });
  const lanes = signal(new Map<string, Lane[]>());
  const items = signal<Item[]>([]);
  const runes = signal<Rune[]>([]);
  const augments = signal<Augment[]>([]);
  const itemsById = computed(() => new Map(items.value.map((item) => [item.id, item])));

  const want = onceEach<Kind>({
    async champions() {
      // together, so that the lanes' chips do not move what is below them
      const [{ champions: all, lang }, known] = await Promise.all([
        loadChampionList(patch),
        loadLanes(patch, ended),
      ]);
      lanes.value = known;
      champions.value = { champions: all.filter(isOwnChampion), lang };
    },
    async items() {
      items.value = await loadItems(patch, ended);
    },
    async runes() {
      runes.value = await loadRunes(patch, ended);
    },
    async augments() {
      augments.value = await loadAugments(patch, ended);
    },
  });

  return { champions, lanes, items, itemsById, runes, augments, want };
}
