// What narrows a list down: the regions as signs, what a card costs, and a choice for everything else. Its
// rows are as high before the lists are there.
import type { ComponentChildren, FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { FILTERS, type FilterName } from "../state/address";
import type { CardsState } from "../state/cards";
import { thingOf } from "../state/library";
import { choicesOf, HIGH_COST } from "../state/lists";
import { wordFor } from "../state/names";
import { pictureOf } from "../state/pictures";
import { FilterSelect } from "./FilterSelect";
import { starsOf } from "./things";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: CardsState;
}

const COSTS = Array.from({ length: HIGH_COST + 1 }, (_, cost) => String(cost));

/** the filters of the list that shows */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const { kind } = state.picks.value;
  const names: readonly FilterName[] = FILTERS[kind];
  const picked = Object.keys(state.filters.value);
  const isFiltered = picked.length > 0 || state.text.value !== "";
  // a picked one has the name of what is picked, which comes with the list
  const isNameless = picked.length > 0 && !state.isListed.value;
  return (
    <div class="card-filters">
      <label class="view-frame__find card-filters__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          value={state.text.value}
          placeholder={t(`find_${kind}`)}
          aria-label={t(`find_${kind}`)}
          onInput={(e) => state.type(e.currentTarget.value)}
        />
      </label>
      {names.includes("region") && <Regions t={t} state={state} />}
      {names.includes("cost") && (
        <div class="card-filters__row" role="group" aria-label={t("cost")}>
          {COSTS.map((cost) => (
            <Toggle key={cost} state={state} filter="cost" id={cost} title={`${t("cost")} ${cost}`}>
              <span class="num">{Number(cost) === HIGH_COST ? `${cost}+` : cost}</span>
            </Toggle>
          ))}
        </div>
      )}

      <div class={isNameless ? "card-filters__row is-away" : "card-filters__row"}>
        {names
          .filter((name) => name !== "region" && name !== "cost")
          .map((name) => (
            <Choice key={name} t={t} state={state} name={name} />
          ))}
        <button
          type="button"
          class={isFiltered ? "chip" : "chip is-away"}
          onClick={state.clearFilters}
        >
          {t("clear")}
        </button>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** the regions that have something in this list */
function Regions({ t, state }: FilterBarProps) {
  const ids = state.isListed.value ? choicesOf(state, state.picks.value.kind, "region") : [];
  return (
    <div class="card-filters__row" role="group" aria-label={t("region")}>
      {ids.map((id) => {
        const region = thingOf(state, "regions", id);
        const source = pictureOf(state.version, region?.icon ?? null, 80);
        const name = region?.name ?? id;
        return (
          <Toggle key={id} state={state} filter="region" id={id} title={name}>
            {source ? <img src={source} alt="" width={26} height={26} /> : <span>{name}</span>}
          </Toggle>
        );
      })}
    </div>
  );
}

/** Toggle's props */
interface ToggleProps {
  state: CardsState;
  filter: FilterName;
  id: string;
  title: string;
  children: ComponentChildren;
}

/** several can be on */
function Toggle({ state, filter, id, title, children }: ToggleProps) {
  const picked = state.filters.value[filter] ?? [];
  const isOn = picked.includes(id);
  const others = picked.filter((one) => one !== id);
  return (
    <button
      type="button"
      class="card-filters__toggle"
      aria-pressed={isOn}
      aria-label={title}
      title={title}
      onClick={() => state.pickFilter(filter, isOn ? others : [...others, id])}
    >
      {children}
    </button>
  );
}

/** a filter of which one is picked */
function Choice({ t, state, name }: FilterBarProps & { name: FilterName }) {
  const { kind } = state.picks.value;
  const ids = state.isListed.value ? choicesOf(state, kind, name) : [];
  const [picked = ""] = state.filters.value[name] ?? [];
  const named = ids.map((id) => ({ id, name: nameOf(id) }));
  // two keywords can have the same name, which the filter takes as one
  const choices = named.filter(
    (choice, index) => named.findIndex((one) => one.name === choice.name) === index,
  );
  if (name === "keyword") {
    choices.sort((a, b) => a.name.localeCompare(b.name, window.CD.lang));
  }
  return (
    <FilterSelect
      label={t(name)}
      choices={choices}
      picked={picked}
      onPick={(id) => state.pickFilter(name, id ? [id] : [])}
    />
  );

  function nameOf(id: string) {
    switch (name) {
      case "set":
        return thingOf(state, "sets", id)?.name ?? id;
      case "keyword":
        return thingOf(state, "keywords", id)?.name || id;
      case "source":
        return t(`source_${id}`);
      case "stars":
        return starsOf(Number(id));
      case "type":
        return wordFor(state, "types", id);
      case "style":
        return wordFor(state, "playStyles", id);
      case "difficulty":
        return wordFor(state, "difficulties", id);
      default:
        return wordFor(state, "rarities", id);
    }
  }
}
