// What narrows a list down: the text, and for the skins their weapon and their theme.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import { FILTERS, type FilterName } from "../state/address";
import type { AgentsState } from "../state/agents";
import { choicesOf } from "../state/lists";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: AgentsState;
}

/** what the text finds in the list that shows */
export function findOf(t: Translate, state: AgentsState) {
  const { kind } = state.picks.value;
  return t(kind === "agents" || kind === "skins" ? `find_${kind}` : "find");
}

/** on a wide page the text is typed in the side column */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const names = FILTERS[state.picks.value.kind];
  return (
    <ListFilters state={state} find={findOf(t, state)} clear={t("clear")}>
      {names.length > 0 &&
        names.map((name) => <Choice key={name} t={t} state={state} name={name} />)}
    </ListFilters>
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** one is picked; a skin line that came back is one choice with several ids */
function Choice({ t, state, name }: FilterBarProps & { name: FilterName }) {
  const filters = state.filters.value;
  return (
    <FilterSelect
      label={t(`filter_${name}`)}
      choices={choicesOf(state, state.entries.value, name, filters)}
      picked={(filters[name] ?? []).join(",")}
      onPick={(ids) => state.pickFilter(name, ids ? ids.split(",") : [])}
    />
  );
}
