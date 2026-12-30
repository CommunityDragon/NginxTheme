// Everything of a set, each kind loaded when something needs it, and found by its key.
import { computed, type ReadonlySignal, signal } from "@preact/signals";
import { onceEach } from "../../../lib/once-each";
import type { GameWord } from "../../../lib/words";
import type { ListKind } from "./address";
import { type Lists, loadFile, loadRules } from "./files";
import type { Rules } from "./rules";

export type Library = ReturnType<typeof createLibrary>;

const byKey = <T extends { key: string }>(list: ReadonlySignal<T[]>) =>
  computed(() => new Map(list.value.map((thing) => [thing.key, thing])));

/** the lists as signals, empty until they are there */
export function createLibrary(version: string, ended: AbortSignal) {
  /** its number: 19 */
  const set = signal(0);
  const champions = signal<Lists["champions"]>([]);
  const traits = signal<Lists["traits"]>([]);
  const items = signal<Lists["items"]>([]);
  const augments = signal<Lists["augments"]>([]);
  /** what the files call the ids in them: the kinds of items, the styles of traits and augments */
  const words = signal<GameWord[]>([]);
  /** the numbers of a match: undefined until it is known, null when the version has none */
  const rules = signal<Rules | null | undefined>(undefined);

  async function load<K extends ListKind>(kind: K) {
    const file = await loadFile(version, kind, ended);
    words.value = [...words.peek(), ...(file.words ?? [])];
    return file;
  }

  const want = onceEach<ListKind | "rules">({
    async champions() {
      const file = await load("champions");
      champions.value = file.champions;
      set.value = file.set;
    },
    async traits() {
      traits.value = (await load("traits")).traits;
    },
    async items() {
      items.value = (await load("items")).items;
    },
    async augments() {
      augments.value = (await load("augments")).augments;
    },
    async rules() {
      rules.value = await loadRules(version, ended);
    },
  });

  return {
    set,
    champions,
    traits,
    items,
    augments,
    words,
    rules,
    byKey: {
      champions: byKey(champions),
      traits: byKey(traits),
      items: byKey(items),
      augments: byKey(augments),
    },
    want,
  };
}
