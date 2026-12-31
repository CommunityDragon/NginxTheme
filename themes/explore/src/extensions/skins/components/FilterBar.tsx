// What narrows a list down: the text, what a skin has of its own, and the champion, the skin line, the rarity and the
// patch.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import { FilterSelect } from "../../../components/FilterSelect";
import { ListFilters } from "../../../components/ListFilters";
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

/** what the text finds in the list that shows */
export const findOf = (t: Translate, state: SkinsState) =>
  t(state.picks.value.kind === "skins" ? "find_skins" : "find");

/** on a wide page the text is typed in the side column */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const { kind } = state.picks.value;
  const names = filtersIn(state.version, kind);
  return (
    <ListFilters
      state={state}
      find={findOf(t, state)}
      clear={t("clear")}
      top={kind === "skins" && <OwnChips t={t} state={state} />}
    >
      {names.length > 0 &&
        names.map((name) => <Choice key={name} t={t} state={state} name={name} />)}
    </ListFilters>
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** one press for all skins with a recall of their own. They stand there before the list does; a patch whose files do
 *  not say it has none */
function OwnChips({ t, state }: FilterBarProps) {
  const { version, isListed, entries, filters, pickFilter } = state;
  const kinds = ownKindsIn(version);
  const shown = isListed.value ? ownAmong(entries.value, kinds) : kinds;
  return (
    <FilterChips
      chips={shown.map((id) => ({ id, name: t(`own_${id}`) }))}
      picked={filters.value.own?.[0] ?? ""}
      onPick={(id) => pickFilter("own", id ? [id] : [])}
    />
  );
}

/** rarities and patches have their names here, the others in the files */
function Choice({ t, state, name }: FilterBarProps & { name: ChoiceName }) {
  const { kind } = state.picks.value;
  const filters = state.filters.value;
  const nameOf = (id: string) => (name === "rarity" ? rarityName(t, state, id) : patchName(t, id));
  const choices = choicesOf(state, state.entries.value, name, { kind, filters });

  return (
    <FilterSelect
      label={t(`filter_${name}`)}
      choices={choices.map(({ id, name: title }) => ({ id, name: title || nameOf(id) }))}
      picked={filters[name]?.[0] ?? ""}
      onPick={(id) => state.pickFilter(name, id ? [id] : [])}
    />
  );
}
