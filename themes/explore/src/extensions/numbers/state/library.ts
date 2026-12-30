// The lists of a patch: champions, items, runes and augments, each loaded when something needs it.
import { batch, computed, type Signal, signal } from "@preact/signals";
import { type ChampionList, isOwnChampion, loadChampionList } from "../../../lib/champion-list";
import { onceEach } from "../../../lib/once-each";
import type { GameWord } from "../../../lib/words";
import type { Kind } from "./address";
import { type Augment, type Item, type Lane, loadLanes, loadList, type Rune } from "./files";

export type Library = ReturnType<typeof createLibrary>;

/** the lists as signals, empty until they are there */
export function createLibrary(patch: string, ended: AbortSignal) {
  const champions = signal<ChampionList>({ champions: [] });
  const lanes = signal(new Map<string, Lane[]>());
  const items = signal<Item[]>([]);
  const runes = signal<Rune[]>([]);
  const augments = signal<Augment[]>([]);
  /** what the files call the ids in them */
  const words = signal<GameWord[]>([]);
  const itemsById = computed(() => new Map(items.value.map((item) => [item.id, item])));

  async function fill<T>(list: Signal<T[]>, kind: "items" | "runes" | "augments") {
    const file = await loadList<T>(patch, kind, ended);
    batch(() => {
      list.value = file.things;
      words.value = [...words.value, ...file.words];
    });
  }

  const want = onceEach<Exclude<Kind, "units">>({
    async champions() {
      // together, so that the lanes' chips do not move what is below them
      const [{ champions: all, lang }, known] = await Promise.all([
        loadChampionList(patch),
        loadLanes(patch, ended),
      ]);
      lanes.value = known;
      champions.value = { champions: all.filter(isOwnChampion), lang };
    },
    items: () => fill(items, "items"),
    runes: () => fill(runes, "runes"),
    augments: () => fill(augments, "augments"),
  });

  return { champions, lanes, items, itemsById, runes, augments, words, want };
}
