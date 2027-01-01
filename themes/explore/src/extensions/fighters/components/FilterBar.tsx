// What narrows a list down: the faces of the fighters, and a choice for everything else.
import type { FunctionComponent } from "preact";
import { type ListFilter, ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import { spelledOut } from "../../../lib/words";
import { FILTERS, type FilterName, tabOf } from "../state/address";
import type { FightersState } from "../state/fighters";
import { fighterOf } from "../state/library";
import { choicesOf } from "../state/lists";
import { nameOf } from "./things";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: FightersState;
}

/** the filters of the list that shows; one without a choice in this version is left out */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const list = state.list.value;
  return (
    <ListFilters
      state={state}
      find={t(`find_${tabOf(list)}`)}
      filters={FILTERS[list]
        .map((name) => filterOf(t, state, name))
        .filter(({ choices }) => !state.isListed.value || choices.length > 0)}
    />
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** those that have something in this list */
function filterOf(t: Translate, state: FightersState, name: FilterName): ListFilter {
  const picked = state.filters.value[name] ?? [];
  const ids = choicesOf(state, state.entries.value, name, picked);
  const isOfFighters = name === "of";
  return {
    id: name,
    label: t(isOfFighters ? "fighters" : name),
    look: isOfFighters ? "signs" : "list",
    choices: ids.map((id) =>
      isOfFighters ? faceOf(state, id) : { id, name: nameOf(t, state, name, id) },
    ),
    picked,
    onPick: (some) => state.pickFilter(name, some),
  };
}

function faceOf(state: FightersState, id: string) {
  const { name = spelledOut(id), portraits } = fighterOf(state, id) ?? {};
  const path = portraits?.small ?? portraits?.large ?? null;
  return { id, name, picture: pictureOf(state.version, path, 80) };
}
