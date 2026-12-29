// The lists of a patch: champions, items, runes and augments, each loaded when something needs it.
import { computed, signal } from "@preact/signals";
import { type ChampionList, isOwnChampion, loadChampionList } from "../../../lib/champion-list";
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

  const loaders: Record<Kind, () => Promise<void>> = {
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
  };
  const asked: Partial<Record<Kind, Promise<void>>> = {};

  /** loads a list once; one that failed is asked for again the next time */
  function want(kind: Kind): Promise<void> {
    asked[kind] ??= loaders[kind]().catch((error) => {
      asked[kind] = undefined;
      throw error;
    });
    return asked[kind];
  }

  return { champions, items, itemsById, runes, augments, want };
}
