// Everything of a set, each kind loaded when something needs it, and found by its key.
import { computed, type ReadonlySignal, signal } from "@preact/signals";
import { onceEach } from "../../../lib/once-each";
import type { Kind } from "./address";
import { type Lists, loadFile } from "./files";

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

  const want = onceEach<Kind>({
    async champions() {
      const file = await loadFile(version, "champions", ended);
      champions.value = file.champions;
      set.value = file.set;
    },
    async traits() {
      traits.value = (await loadFile(version, "traits", ended)).traits;
    },
    async items() {
      items.value = (await loadFile(version, "items", ended)).items;
    },
    async augments() {
      augments.value = (await loadFile(version, "augments", ended)).augments;
    },
  });

  return {
    set,
    champions,
    traits,
    items,
    augments,
    byKey: {
      champions: byKey(champions),
      traits: byKey(traits),
      items: byKey(items),
      augments: byKey(augments),
    },
    want,
  };
}
