// The view's state: what is picked and what the files have about it (picked.ts), and what the filters leave of the
// list that shows (found.ts).
import { computed } from "@preact/signals";
import type { Translate } from "../../../lib/dict";
import { createFound, type Found } from "./found";
import { createPicked } from "./picked";

export type NumbersState = ReturnType<typeof createNumbers>;

/** champions, items, runes, augments and units of a patch ("lol/latest") */
export function createNumbers(patch: string, t: Translate, ended: AbortSignal) {
  const picked = createPicked(patch, ended);
  return {
    ...picked,
    ...createFound(picked, t),
    /** what the sheet is about, undefined on a list */
    inSheet: computed((): Found | undefined => {
      const { kind, key } = picked.picks.value;
      return key === "" ? undefined : { kind, thing: { id: key, name: "" } };
    }),
  };
}
