// What narrows a list of the set down: the text, and what an item gives or the tier of an augment.
import type { FunctionComponent } from "preact";
import { type FilterChoice, type ListFilter, ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import { inOrder, wordFor } from "../../../lib/words";
import { type Kind, listOf } from "../state/address";
import { STATS } from "../state/amounts";
import { byTier, statsIn } from "../state/lists";
import { nameOf } from "../state/names";
import type { SetState } from "../state/tftset";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: SetState;
}

/** the filter of the list that shows stands there before the list does */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const list = state.list.value;
  return (
    <ListFilters
      state={state}
      find={t(`find_${listOf(list)}`)}
      filters={filtersOf(t, state, list)}
    />
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

function filtersOf(t: Translate, state: SetState, list: Kind): ListFilter[] {
  const filter = (name: string, choices: FilterChoice[]): ListFilter => ({
    id: name,
    label: t(`filter_${name}`),
    choices,
    picked: state.only.value ? [state.only.value] : [],
    onPick: ([id = ""]) => state.pickOnly(id),
  });
  switch (list) {
    case "items": {
      const stats = inOrder(STATS, state.items.value.flatMap(statsIn));
      return [
        filter(
          "stat",
          stats.map((id) => ({ id, name: wordFor(t, "stat", id) })),
        ),
      ];
    }
    case "augments": {
      // those without a tier are no choice
      const tiers = byTier(state.augments.value, { words: state.words.value });
      return [
        filter(
          "tier",
          tiers.map(({ id }) => ({ id, name: nameOf(t, state, "style", id) })),
        ),
      ];
    }
    default:
      return [];
  }
}
