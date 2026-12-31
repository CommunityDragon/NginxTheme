// What narrows a list down: the words, the game, what the patch did, the game mode, and the screen that shows a picture.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { ListFilters } from "../../../components/ListFilters";
import { wordFor } from "../../../lib/words";
import type { FilterName } from "../state/address";
import type { InterfaceState } from "../state/interface";
import { choicesOf, filtersOf, modeName, screenName } from "../state/lists";

/** FilterBar's props */
export interface FilterBarProps {
  state: InterfaceState;
}

/** on a wide page the text is typed in the side column */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ state }) => {
  const { t, game } = state;
  const { kind } = state.picks.value;
  return (
    <ListFilters state={state} find={t(`find_${kind}`)} clear={t("clear")}>
      {filtersOf(kind, game).map((name) => (
        <Choice key={name} state={state} name={name} />
      ))}
    </ListFilters>
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** a filter has its place before the list says what it can have */
function Choice({ state, name }: FilterBarProps & { name: FilterName }) {
  const { t, game, byId } = state;
  const { kind } = state.picks.value;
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

  return (
    <FilterSelect
      label={t(`filter_${name}`)}
      choices={choices}
      picked={filters[name]?.[0] ?? ""}
      onPick={(id) => state.pickFilter(name, id ? [id] : [])}
    />
  );
}
