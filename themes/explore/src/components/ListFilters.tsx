// What narrows a list of a view down (lib/list-state), in the row over it (components/KindBar): the text, and a button
// to a sheet with everything else. What is picked there stands under it. Its styles are in styles/list-filters.css.
import type { ReadonlySignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { t } from "../api";
import type { ListedThing, ListView } from "../lib/list-state";
import { FilterChips } from "./FilterChips";
import { FilterSelect } from "./FilterSelect";
import { FilterToggle } from "./FilterToggle";
import { Icon } from "./Icon";
import { Tearsheet } from "./Tearsheet";

/** one of the things a filter has to choose from */
export interface FilterChoice {
  id: string;
  name: string;
  /** the address of a small one */
  picture?: string;
  /** what stands there without a picture, when that is shorter than the name */
  sign?: string;
  /** of a chip: the address of a picture that is drawn in the colour of the text */
  icon?: string;
}

/** a filter of a list */
export interface ListFilter {
  id: string;
  /** what it is about: "Rarity" */
  label: string;
  /** an empty list while they are on their way */
  choices: FilterChoice[];
  /** the ids of those that are picked */
  picked: string[];
  onPick: (ids: string[]) => void;
  /** what a list shows while none is picked, when that is not everything: "Summoner's Rift" */
  none?: string;
  /** "list": the browser's own, for one of them. "chips": one of a few, all in sight. "signs": several, by their
   *  pictures or as short as a number */
  look?: "list" | "chips" | "signs";
}

/** ListFilters' props */
export interface ListFiltersProps {
  state: Pick<
    ListView<ListedThing>,
    "text" | "type" | "isFiltered" | "clearFilters" | "filterSheet" | "isListed"
  > & { found: ReadonlySignal<readonly unknown[]> };
  /** what the text finds: "Find a skin" */
  find: string;
  filters?: ListFilter[];
}

/** an only filter needs no sheet */
export const ListFilters: FunctionComponent<ListFiltersProps> = (props) => {
  const { state, find, filters = [] } = props;
  const [first] = filters;
  const isAlone = filters.length === 1 && (first.look ?? "list") === "list";
  const count = filters.reduce((sum, { picked }) => sum + picked.length, 0);

  return (
    <>
      <label class="view-frame__find list-filters__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          autocapitalize="off"
          autocorrect="off"
          value={state.text.value}
          placeholder={find}
          aria-label={find}
          onInput={(e) => state.type(e.currentTarget.value)}
        />
      </label>
      {isAlone && (
        <OneOfList filter={first} none={first.none} icon={first.none ? undefined : "filters"} />
      )}
      {!isAlone && filters.length > 0 && (
        <>
          <button
            type="button"
            class={`chip icon-chip list-filters__open ${count > 0 ? "is-picked" : ""}`}
            aria-haspopup="dialog"
            aria-label={t("sheet.filters")}
            onClick={state.filterSheet.open}
          >
            <Icon name="filters" class="sm icon-chip__icon" />
            <span>{t("sheet.filters")}</span>
          </button>
          {count > 0 && <PickedOnes filters={filters} onClear={state.clearFilters} />}
          <FilterSheet state={state} filters={filters} />
        </>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ListFilters.displayName = "ListFilters";
}

/** OneOfList's props */
interface OneOfListProps {
  filter: ListFilter;
  none?: string;
  icon?: string;
}

function OneOfList({ filter, none, icon }: OneOfListProps) {
  const { label, choices, picked, onPick } = filter;
  return (
    <FilterSelect
      label={label}
      none={none}
      icon={icon}
      choices={choices}
      picked={picked[0] ?? ""}
      onPick={(id) => onPick(id ? [id] : [])}
    />
  );
}

/** a press takes one away again */
function PickedOnes({ filters, onClear }: { filters: ListFilter[]; onClear: () => void }) {
  const all = filters.flatMap((filter) => filter.picked.map((id) => ({ filter, id })));
  return (
    <div class="list-filters__picked">
      {all.map(({ filter: { id: of, label, choices, picked, onPick }, id }) => {
        const choice = choices.find((one) => one.id === id);
        return (
          <button
            key={`${of}/${id}`}
            type="button"
            class="chip is-picked"
            title={label}
            onClick={() => onPick(picked.filter((one) => one !== id))}
          >
            {choice?.name ?? label}
            <Icon name="x" class="sm" />
          </button>
        );
      })}
      {all.length > 1 && (
        <button type="button" class="chip" onClick={onClear}>
          {t("sheet.clear")}
        </button>
      )}
    </div>
  );
}

/** the list under it follows at once */
function FilterSheet({ state, filters }: Required<Pick<ListFiltersProps, "state" | "filters">>) {
  const { isOpen, close } = state.filterSheet;
  const count = state.found.value.length;
  // one that this version has nothing for is not there
  const shown = filters.filter(
    ({ choices, picked }) => choices.length + picked.length > 0 || !state.isListed.value,
  );
  return (
    <Tearsheet
      label={t("sheet.filters")}
      size="narrow"
      isOpen={isOpen.value}
      onClose={close}
      footer={
        <>
          <button
            type="button"
            class="btn"
            disabled={!state.isFiltered.value}
            onClick={state.clearFilters}
          >
            {t("sheet.clear")}
          </button>
          <button type="button" class="btn primary" onClick={close}>
            {state.isListed.value
              ? t("sheet.show", { n: count.toLocaleString(window.CD.lang) })
              : t("sheet.close")}
          </button>
        </>
      }
    >
      {shown.map((filter) => (
        <div key={filter.id} class={`filter-row is-${filter.look ?? "list"}`}>
          <span class="filter-row__label">{filter.label}</span>
          <FilterControl filter={filter} />
        </div>
      ))}
    </Tearsheet>
  );
}

function FilterControl({ filter }: { filter: ListFilter }) {
  const { look = "list", label, choices, picked, onPick } = filter;
  switch (look) {
    case "list":
      return <OneOfList filter={filter} none={filter.none ?? t("sheet.all")} />;
    case "chips":
      return (
        <FilterChips
          chips={choices}
          picked={picked[0] ?? ""}
          onPick={(id) => onPick(id ? [id] : [])}
        />
      );
    default:
      return (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a row of its own in every browser
        <div class="filter-signs" role="group" aria-label={label}>
          {choices.map(({ id, name, picture, sign = name }) => (
            <FilterToggle key={id} id={id} title={name} picked={picked} onPick={onPick}>
              {picture ? <img src={picture} alt="" width={36} height={36} /> : <span>{sign}</span>}
            </FilterToggle>
          ))}
        </div>
      );
  }
}
