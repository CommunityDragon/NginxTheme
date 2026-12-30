// The versions that changed numbers and that the typed text leaves, for the list and the side column.
import type { AgentsState } from "../state/agents";
import { thingOf } from "../state/library";
import { patchesWith } from "../state/patches";

/** what a rule is about: a mode or a shield */
export const ruleOwner = (state: AgentsState, id: string) =>
  (thingOf(state, "modes", id) ?? thingOf(state, "shields", id))?.name;

export const patchesFound = (state: AgentsState) =>
  patchesWith(state.patches.value?.versions ?? [], state.text.value, (id) => ruleOwner(state, id));
