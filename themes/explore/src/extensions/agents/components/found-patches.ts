// The versions that changed numbers and that the typed text leaves, for the list and the steps through it.
import { nearestName, spelled } from "../../../lib/nearest-name";
import type { AgentsState } from "../state/agents";
import { thingOf } from "../state/library";
import { namesIn, patchesWith } from "../state/patches";

/** what a rule is about: a mode or a shield */
export const ruleOwner = (state: AgentsState, id: string) =>
  (thingOf(state, "modes", id) ?? thingOf(state, "shields", id))?.name;

export const patchesFound = (state: AgentsState) =>
  patchesWith(state.patches.value?.versions ?? [], state.text.value, (id) => ruleOwner(state, id));

/** a name in them that is nearly what was typed, when none is left; "" for none */
export function nearestInPatches(state: AgentsState) {
  if (patchesFound(state).length > 0) {
    return "";
  }
  const names = (state.patches.value?.versions ?? []).flatMap((patch) =>
    namesIn(patch, (id) => ruleOwner(state, id)),
  );
  return nearestName(state.text.value, [...new Set(names)].map(spelled));
}
