// What narrows a list of models down: the text, and in a list with many headings those: the faces of all
// fighters, or a choice of guns.
import type { FunctionComponent } from "preact";
import { type ListFilter, ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import { headingsIn } from "../state/lists";
import type { ModelsState } from "../state/models";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: ModelsState;
}

/** the headings as a filter */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const { filter, hasFaces } = state.listShown.value;
  const ofHeading: ListFilter | undefined = filter
    ? {
        id: "of",
        label: t(filter),
        look: hasFaces ? "signs" : "list",
        choices: headingsIn(state.headings.value, state.entries.value).map(
          ({ id, name = id, picture }) => ({ id, name, picture }),
        ),
        picked: state.filters.value.of ?? [],
        onPick: (ids) => state.pickFilter("of", ids),
      }
    : undefined;
  return (
    <ListFilters state={state} find={t("find")} filters={ofHeading ? [ofHeading] : undefined} />
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}
