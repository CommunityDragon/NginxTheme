// What narrows a list down: the text, and what its things differ in: the species or the group, the rarity, the
// features.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { ListFilters } from "../../../components/ListFilters";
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

/** on a wide page the text is typed in the side column */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const names = filtersOf(state.picks.value.kind, state.entries.value);
  return (
    <ListFilters state={state} find={t("find")} clear={t("clear")}>
      {names.length > 0 &&
        names.map((name) => <Choice key={name} t={t} state={state} name={name} />)}
    </ListFilters>
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

function Choice({ t, state, name }: FilterBarProps & { name: FilterName }) {
  const { kind } = state.picks.value;
  const filters = state.filters.value;
  const choices = choicesOf(state.entries.value, name, { kind, filters });

  return (
    <FilterSelect
      label={t(name === "of" && kind === "legends" ? "species" : `filter_${name}`)}
      choices={choices.map(({ id, name: title }) => ({ id, name: title || wordFor(t, name, id) }))}
      picked={filters[name]?.[0] ?? ""}
      onPick={(id) => state.pickFilter(name, id ? [id] : [])}
    />
  );
}
