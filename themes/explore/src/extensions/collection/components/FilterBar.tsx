// What narrows a list down: the text, and what its things differ in: the species or the group, the rarity, the
// features.
import type { FunctionComponent } from "preact";
import { type ListFilter, ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import { wordFor } from "../../../lib/words";
import type { FilterName } from "../state/address";
import type { CollectionState } from "../state/collection";
import { choicesOf, filtersOf } from "../state/lists";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: CollectionState;
}

/** the filters of the list that shows */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const names = filtersOf(state.list.value, state.entries.value);
  return (
    <ListFilters
      state={state}
      find={t("find")}
      filters={names.map((name) => filterOf(t, state, name))}
    />
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

function filterOf(t: Translate, state: CollectionState, name: FilterName): ListFilter {
  const kind = state.list.value;
  const filters = state.filters.value;
  const choices = choicesOf(state.entries.value, name, { kind, filters });
  return {
    id: name,
    label: t(name === "of" && kind === "legends" ? "species" : `filter_${name}`),
    choices: choices.map(({ id, name: title }) => ({ id, name: title || wordFor(t, name, id) })),
    picked: filters[name] ?? [],
    onPick: (ids) => state.pickFilter(name, ids),
  };
}
