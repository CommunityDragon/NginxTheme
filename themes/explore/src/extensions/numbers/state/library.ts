// The lists of a patch: champions, items, runes and augments, each loaded when something needs it.
import { computed, signal } from "@preact/signals";
import { type ChampionList, isOwnChampion, loadChampionList } from "../../../lib/champion-list";
import { onceEach } from "../../../lib/once-each";
import type { Kind } from "./address";
import { type Augment, type Item, loadAugments, loadItems, loadRunes, type Rune } from "./files";

export type Library = ReturnType<typeof createLibrary>;

/** the lists as signals, empty until they are there */
export function createLibrary(patch: string, ended: AbortSignal) {
  const champions = signal<ChampionList>({ champions: [] });
  const items = signal<Item[]>([]);
  const runes = signal<Rune[]>([]);
  const augments = signal<Augment[]>([]);
  const itemsById = computed(() => new Map(items.value.map((item) => [item.id, item])));

  const want = onceEach<Kind>({
    async champions() {
      const { champions: all, lang } = await loadChampionList(patch);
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

  return { champions, items, itemsById, runes, augments, want };
}
