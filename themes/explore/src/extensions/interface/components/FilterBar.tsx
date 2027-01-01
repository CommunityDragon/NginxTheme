// What narrows a list down: the words, the game, what the patch did, the game mode, and the screen that shows a picture.
import type { FunctionComponent } from "preact";
import { type ListFilter, ListFilters } from "../../../components/ListFilters";
import { wordFor } from "../../../lib/words";
import type { FilterName } from "../state/address";
import type { InterfaceState } from "../state/interface";
import { choicesOf, filtersOf, modeName, screenName } from "../state/lists";

/** FilterBar's props */
export interface FilterBarProps {
  state: InterfaceState;
}

/** the filters of the list that shows */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ state }) => {
  const list = state.list.value;
  return (
    <ListFilters
      state={state}
      find={state.t(`find_${list}`)}
      filters={filtersOf(list, state.game).map((name) => filterOf(state, name))}
    />
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** a filter has its place before the list says what it can have */
function filterOf(state: InterfaceState, name: FilterName): ListFilter {
  const { t, game, byId } = state;
  const kind = state.list.value;
  const filters = state.filters.value;
  const { compare } = new Intl.Collator(window.CD.lang, { numeric: true });
  const nameOf = (id: string) => {
    if (name === "patch") {
      return t(`patch_${id}`, { patch: state.before.value });
    }
    if (name === "mode") {
      return modeName(t, id);
    }
    return name === "on" ? screenName(byId.screens.value, id) : wordFor(t, name, id);
  };
  const choices = choicesOf(state.entries.value, name, { kind, filters, text: "", game })
    .map((id) => ({ id, name: nameOf(id) }))
    .sort((one, other) => compare(one.name, other.name));

  return {
    id: name,
    label: t(`filter_${name}`),
    choices,
    picked: filters[name] ?? [],
    onPick: (ids) => state.pickFilter(name, ids),
  };
}
