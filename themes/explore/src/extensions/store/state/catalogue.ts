// The extensions the page lists: the registry, or that it is on its way or could not be reached.
import { computed, signal } from "@preact/signals";
import { API_VERSION } from "../sandbox/protocol";
import { added, bringUpToDate } from "./added";
import { type Entry, textIn } from "./entry";
import { loadRegistry } from "./registry";
import { isBlocked, type Registry, waitingUpdate } from "./updates";

export const registry = signal<Registry | null>(null);
export const hasFailed = signal(false);
/** what the visitor types in the search field */
export const query = signal("");

/** asks for the list; again after a failure */
export async function loadCatalogue(again = false) {
  hasFailed.value = false;
  try {
    registry.value = await loadRegistry(again);
    await bringUpToDate();
  } catch {
    hasFailed.value = true;
  }
}

/** every extension that can be added to this page */
export const available = computed(() =>
  (registry.value?.extensions ?? [])
    .filter((entry) => entry.api <= API_VERSION && !isBlocked(registry.value?.blocked ?? [], entry))
    .sort((a, b) => textIn(a.name).localeCompare(textIn(b.name), window.CD.lang)),
);

/** the extension with this id: as it was added, else as the registry has it */
export const entryById = (id: string): Entry | undefined =>
  added.value[id]?.entry ?? available.value.find((entry) => entry.id === id);

/** a newer version that waits for the visitor's yes */
export const updateOf = (id: string): Entry | undefined =>
  registry.value ? waitingUpdate(added.value[id], registry.value) : undefined;

/** the ones whose name or description has every word typed, in the page's language or in English */
export function matching(entries: Entry[], typed: string) {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter(({ id, name, description }) => {
    const texts = [id, textIn(name), textIn(description), name.en, description.en];
    const text = texts.join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
