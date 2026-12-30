// What narrows a list down: the regions as signs, what a card costs, a choice for everything else, and what
// is only on or off. Its rows are as high before the lists are there.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { FilterToggle } from "../../../components/FilterToggle";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import { spelledOut } from "../../../lib/words";
import { FILTERS, type FilterName, tabOf } from "../state/address";
import type { CardsState } from "../state/cards";
import { collectionOf, YES } from "../state/collectibles";
import { thingOf } from "../state/library";
import { choicesOf, HIGH_COST } from "../state/lists";
import { kindText, rarityText, wordFor } from "../state/names";
import { starsOf } from "./things";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: CardsState;
}

/** filters that only ask whether something is so */
const YES_NO: FilterName[] = ["store", "legacy"];

const COSTS = Array.from({ length: HIGH_COST + 1 }, (_, cost) => String(cost));

/** the filters of the list that shows */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const { kind } = state.picks.value;
  const names: readonly FilterName[] = FILTERS[kind];
  const picked = Object.keys(state.narrowed.value);
  const find = t(`find_${tabOf(kind)}`);
  const isFiltered = picked.length > 0 || state.text.value !== "";
  // a picked one has the name of what is picked, which comes with the list
  const isNameless = picked.length > 0 && !state.isListed.value;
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
      {names.includes("region") && <Regions t={t} state={state} />}
      {names.includes("cost") && (
        <div class="list-filters__row" role="group" aria-label={t("cost")}>
          {COSTS.map((cost) => (
            <FilterToggle
              key={cost}
              id={cost}
              title={`${t("cost")} ${cost}`}
              picked={state.filters.value.cost ?? []}
              onPick={(costs) => state.pickFilter("cost", costs)}
            >
              <span class="num">{Number(cost) === HIGH_COST ? `${cost}+` : cost}</span>
            </FilterToggle>
          ))}
        </div>
      )}

      <div class={isNameless ? "list-filters__row is-away" : "list-filters__row"}>
        {names
          .filter((name) => name !== "region" && name !== "cost")
          .map((name) => {
            const Filter = YES_NO.includes(name) ? YesNo : Choice;
            return <Filter key={name} t={t} state={state} name={name} />;
          })}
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
    <div class="list-filters__row" role="group" aria-label={t("region")}>
      {ids.map((id) => {
        const region = thingOf(state, "regions", id);
        const source = pictureOf(state.version, region?.icon ?? null, 80);
        const name = region?.name || spelledOut(id);
        return (
          <FilterToggle
            key={id}
            id={id}
            title={name}
            picked={state.filters.value.region ?? []}
            onPick={(regions) => state.pickFilter("region", regions)}
          >
            {source ? <img src={source} alt="" width={26} height={26} /> : <span>{name}</span>}
          </FilterToggle>
        );
      })}
    </div>
  );
}

type FilterProps = FilterBarProps & { name: FilterName };

/** nothing for what no thing of the version has */
function YesNo({ t, state, name }: FilterProps) {
  const isOn = state.filters.value[name] !== undefined;
  if (
    state.isListed.value &&
    !isOn &&
    choicesOf(state, state.picks.value.kind, name).length === 0
  ) {
    return null;
  }
  return (
    <button
      type="button"
      class="chip"
      aria-pressed={isOn}
      onClick={() => state.pickFilter(name, isOn ? [] : [YES])}
    >
      {t(name)}
    </button>
  );
}

/** a filter of which one is picked */
function Choice({ t, state, name }: FilterProps) {
  const { kind } = state.picks.value;
  const ids = state.isListed.value ? choicesOf(state, kind, name) : [];
  const [picked = ""] = state.filters.value[name] ?? [];
  // the picked collection can be one of which this list has nothing
  const named = [...ids, ...(name === "collection" && picked ? [picked] : [])].map((id) => ({
    id,
    name: nameOf(id),
  }));
  // two keywords can have the same name, which the filter takes as one
  const choices = named.filter(
    (choice, index) => named.findIndex((one) => one.name === choice.name) === index,
  );
  if (name === "keyword" || name === "collection") {
    choices.sort((a, b) => a.name.localeCompare(b.name, window.CD.lang));
  }
  return (
    <FilterSelect
      label={t(name === "collection" ? "itsCollection" : name)}
      choices={choices}
      picked={choices.find((choice) => choice.name === nameOf(picked))?.id ?? picked}
      onPick={(id) => state.pickFilter(name, id ? [id] : [])}
    />
  );

  function nameOf(id: string) {
    switch (name) {
      case "set":
        return thingOf(state, "sets", id)?.name ?? spelledOut(id);
      case "keyword":
        return thingOf(state, "keywords", id)?.name || spelledOut(id);
      case "collection":
        return collectionOf(state, id) ?? id;
      case "source":
        return kindText(t, state, "source", id);
      case "stars":
        return starsOf(Number(id));
      case "type":
        return wordFor(state, "types", id);
      case "style":
        return wordFor(state, "playStyles", id);
      case "difficulty":
        return wordFor(state, "difficulties", id);
      default:
        return tabOf(kind) === "collection"
          ? rarityText(t, state, id)
          : wordFor(state, "rarities", id);
    }
  }
}
