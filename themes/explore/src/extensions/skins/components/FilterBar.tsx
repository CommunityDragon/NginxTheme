// What narrows a list down: the text, what a skin has of its own, and the champion, the skin line, the rarity and the
// patch.
import type { FunctionComponent } from "preact";
import { type ListFilter, ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import type { ChoiceName } from "../state/address";
import { choicesOf, ownAmong } from "../state/lists";
import { filtersIn, ownKindsIn } from "../state/patches";
import type { SkinsState } from "../state/skins";
import { patchName } from "./texts";
import { rarityName } from "./things";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: SkinsState;
}

/** the filters of the list that shows */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const kind = state.list.value;
  const choices = filtersIn(state.version, kind).map((name) => choiceOf(t, state, name));
  return (
    <ListFilters
      state={state}
      find={t(kind === "skins" ? "find_skins" : "find")}
      filters={kind === "skins" ? [...choices, ownOf(t, state)] : choices}
    />
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** one press for all skins with a recall of their own. They stand there before the list does; a patch whose files do
 *  not say it has none */
function ownOf(t: Translate, { version, isListed, entries, filters, pickFilter }: SkinsState) {
  const kinds = ownKindsIn(version);
  const shown = isListed.value ? ownAmong(entries.value, kinds) : kinds;
  return {
    id: "own",
    label: t("filter_own"),
    look: "chips",
    choices: shown.map((id) => ({ id, name: t(`own_${id}`) })),
    picked: filters.value.own ?? [],
    onPick: (ids: string[]) => pickFilter("own", ids),
  } satisfies ListFilter;
}

/** rarities and patches have their names here, the others in the files */
function choiceOf(t: Translate, state: SkinsState, name: ChoiceName): ListFilter {
  const filters = state.filters.value;
  const nameOf = (id: string) => (name === "rarity" ? rarityName(t, state, id) : patchName(t, id));
  const place = { kind: state.list.value, filters };
  const choices = choicesOf(state, state.entries.value, name, place);
  return {
    id: name,
    label: t(`filter_${name}`),
    choices: choices.map(({ id, name: title }) => ({ id, name: title || nameOf(id) })),
    picked: filters[name] ?? [],
    onPick: (ids) => state.pickFilter(name, ids),
  };
}
