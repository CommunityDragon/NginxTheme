// What narrows a list down: the text, and for the skins their weapon and their theme.
import type { FunctionComponent } from "preact";
import { type ListFilter, ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import { type Kind, type Narrowing, narrowingOf } from "../state/address";
import type { AgentsState } from "../state/agents";
import { choicesOf } from "../state/lists";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: AgentsState;
}

/** the lists that say what else is found besides names */
const OWN_WORDS: Kind[] = ["agents", "skins", "patches"];

/** the filters of the list that shows */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const list = state.list.value;
  return (
    <ListFilters
      state={state}
      find={t(OWN_WORDS.includes(list) ? `find_${list}` : "find")}
      filters={narrowingOf(list).map((name) => filterOf(t, state, name))}
    />
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** one is picked; a skin line that came back is one choice with several ids, and links have one of them */
function filterOf(t: Translate, state: AgentsState, name: Narrowing): ListFilter {
  const filters = state.filters.value;
  const ids = filters[name] ?? [];
  const choices = choicesOf(state, state.entries.value, name, filters);
  const picked = choices.find(({ id }) => ids.some((one) => id.split(",").includes(one)));
  return {
    id: name,
    label: t(`filter_${name}`),
    choices,
    picked: ids.length > 0 ? [picked?.id ?? ids.join(",")] : [],
    onPick: ([ids]) => state.pickFilter(name, ids ? ids.split(",") : []),
  };
}
