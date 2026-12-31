// The champions that stand side by side with all their abilities, which the list does not have: each is a small file.
import { signal } from "@preact/signals";
import { onceByName } from "../../../lib/once-each";
import { type Champion, loadChampion } from "./files";

/** by the champion's key; one is undefined until it is there */
export function createBeside(patch: string, ended: AbortSignal) {
  const beside = signal(new Map<string, Champion>());
  const want = onceByName(async (key: string) => {
    const champion = await loadChampion(patch, key, ended);
    beside.value = new Map(beside.value).set(key, champion);
  });

  return {
    beside,
    /** the numbers of the comparison are there without it */
    wantBeside: (keys: string[]) => {
      Promise.all(keys.map(want)).catch(() => undefined);
    },
  };
}
