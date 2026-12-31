// The lists of a patch: champions, items, runes and augments, each loaded when something needs it.
import { computed, signal } from "@preact/signals";
import { type ChampionList, isOwnChampion, loadChampionList } from "../../../lib/champion-list";
import { createFileLibrary, type Wanted } from "../../../lib/file-library";
import { onceByName } from "../../../lib/once-each";
import {
  type Augment,
  type Item,
  type ListedAugment,
  type ListedItem,
  type ListedStats,
  loadStats,
  locale,
  type Rune,
} from "./files";

export type Library = ReturnType<typeof createLibrary>;

/** what the lists know of their things */
interface Lists {
  items: ListedItem[];
  runes: Rune[];
  augments: ListedAugment[];
}

interface Whole {
  items: Item;
  augments: Augment;
}

const LIGHT = {
  items: { word: "item", part: "numbers" },
  augments: { word: "augment", part: "numbers" },
} as const;

/** the lists as signals, empty until they are there */
export function createLibrary(patch: string, ended: AbortSignal) {
  const files = createFileLibrary<Lists, Whole>(
    patch,
    ["items", "runes", "augments"],
    locale,
    ended,
    { light: LIGHT },
  );
  const { items } = files.lists;
  const champions = signal<ChampionList>({ champions: [] });
  const championStats = signal(new Map<string, ListedStats>());

  async function addChampions() {
    // together, so that the lanes' chips do not move what is below them
    const [{ champions: all, lang }, known] = await Promise.all([
      loadChampionList(patch),
      loadStats(patch, ended),
    ]);
    championStats.value = known;
    champions.value = { champions: all.filter(isOwnChampion), lang };
  }

  return {
    ...files.lists,
    itemsById: computed(() => new Map(items.value.map((item) => [item.id, item]))),
    champions,
    /** what the short list knows of each of them */
    championStats,
    byId: files.byId,
    whole: files.whole,
    restOf: files.restOf,
    /** what the files call the ids in them */
    words: files.words,
    want: onceByName((name: "champions" | Wanted<Lists>) =>
      name === "champions" ? addChampions() : files.want(name),
    ),
  };
}
