// What narrows a list of models down: the text, and in a list with many headings those: the faces of all
// fighters, or a choice of guns. Its rows are as high before the lists are there.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { FilterToggle } from "../../../components/FilterToggle";
import { ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import { headingsIn } from "../state/lists";
import type { ModelsState } from "../state/models";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: ModelsState;
}

/** on a wide page the text is typed in the side column */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const { filter, hasFaces } = state.listShown.value;
  return (
    <ListFilters
      state={state}
      find={t("find")}
      clear={t("clear")}
      top={filter && hasFaces && <Faces state={state} label={t(filter)} />}
    >
      {filter && !hasFaces && <Choice state={state} label={t(filter)} />}
    </ListFilters>
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** the filter with its name */
interface NamedFilterProps {
  state: ModelsState;
  label: string;
}

const choicesOf = (state: ModelsState) => headingsIn(state.headings.value, state.entries.value);

/** several can be picked */
function Faces({ state, label }: NamedFilterProps) {
  return (
    <div class="list-filters__row filter-faces" role="group" aria-label={label}>
      {choicesOf(state).map(({ id, name = id, picture }) => (
        <FilterToggle
          key={id}
          id={id}
          title={name}
          picked={state.filters.value.of ?? []}
          onPick={(ids) => state.pickFilter("of", ids)}
        >
          {picture ? <img src={picture} alt="" width={30} height={30} /> : <span>{name}</span>}
        </FilterToggle>
      ))}
    </div>
  );
}

function Choice({ state, label }: NamedFilterProps) {
  const [picked = ""] = state.filters.value.of ?? [];
  return (
    <FilterSelect
      label={label}
      choices={choicesOf(state).map(({ id, name = id }) => ({ id, name }))}
      picked={picked}
      onPick={(id) => state.pickFilter("of", id ? [id] : [])}
    />
  );
}
