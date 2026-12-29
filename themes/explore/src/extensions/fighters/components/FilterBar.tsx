// What narrows a list down: the faces of the fighters, and a choice for everything else. Its rows are as
// high before the lists are there.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { FilterToggle } from "../../../components/FilterToggle";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import { FILTERS, type FilterName, tabOf } from "../state/address";
import type { FightersState } from "../state/fighters";
import { fighterOf } from "../state/library";
import { choicesOf } from "../state/lists";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: FightersState;
}

/** the filters of the list that shows; on a wide page the text is typed in the side column */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const { kind } = state.picks.value;
  const names = FILTERS[kind];
  const find = t(`find_${tabOf(kind)}`);
  return (
    <div class="list-filters">
      <label class="view-frame__find list-filters__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          value={state.text.value}
          placeholder={find}
          aria-label={find}
          onInput={(e) => state.type(e.currentTarget.value)}
        />
      </label>
      {names.includes("of") && <Faces t={t} state={state} />}
      {names.length > 0 && (
        <div class="list-filters__row">
          {names
            .filter((name) => name !== "of")
            .map((name) => (
              <Choice key={name} t={t} state={state} name={name} />
            ))}
          <button
            type="button"
            class={state.isFiltered.value ? "chip" : "chip is-away"}
            onClick={state.clearFilters}
          >
            {t("clear")}
          </button>
        </div>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** the fighters that have something in this list */
function Faces({ t, state }: FilterBarProps) {
  const picked = state.filters.value.of ?? [];
  const ids = choicesOf(state, state.entries.value, "of", picked);
  return (
    <div class="list-filters__row filter-faces" role="group" aria-label={t("fighters")}>
      {ids.map((id) => {
        const { name = id, portraits } = fighterOf(state, id) ?? {};
        const source = pictureOf(state.version, portraits?.small ?? portraits?.large ?? null, 80);
        return (
          <FilterToggle
            key={id}
            id={id}
            title={name}
            picked={picked}
            onPick={(fighters) => state.pickFilter("of", fighters)}
          >
            {source ? <img src={source} alt="" width={30} height={30} /> : <span>{name}</span>}
          </FilterToggle>
        );
      })}
    </div>
  );
}

/** a filter of which one is picked; one without a choice in this version is left out */
function Choice({ t, state, name }: FilterBarProps & { name: Exclude<FilterName, "of"> }) {
  const picked = state.filters.value[name] ?? [];
  const ids = choicesOf(state, state.entries.value, name, picked);
  if (state.isListed.value && ids.length === 0) {
    return null;
  }
  return (
    <FilterSelect
      label={t(name)}
      choices={ids.map((id) => ({ id, name: t(`${name}_${id}`) }))}
      picked={picked[0] ?? ""}
      onPick={(id) => state.pickFilter(name, id ? [id] : [])}
    />
  );
}
