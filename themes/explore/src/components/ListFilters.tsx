// What narrows a list of a view down (lib/list-state): the text, which on a wide page is typed in the side
// column, and the view's own filters. Its styles are in styles/list-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import type { ListedThing, ListView } from "../lib/list-state";
import { Icon } from "./Icon";

/** ListFilters' props */
export interface ListFiltersProps {
  state: ListView<ListedThing>;
  /** what the text finds: "Find a skin" */
  find: string;
  /** what the button says that takes them all away */
  clear: string;
  /** a row of its own over the others */
  top?: ComponentChildren;
  /** the filters to choose from (components/FilterSelect), none for a list that has only the text */
  children?: ComponentChildren;
}

/** its rows are as high before the lists are there */
export const ListFilters: FunctionComponent<ListFiltersProps> = (props) => {
  const { state, find, clear, top, children } = props;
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
      {top}
      {children && (
        <div class="list-filters__row">
          {children}
          <button
            type="button"
            class={state.isFiltered.value ? "chip" : "chip is-away"}
            onClick={state.clearFilters}
          >
            {clear}
          </button>
        </div>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ListFilters.displayName = "ListFilters";
}
