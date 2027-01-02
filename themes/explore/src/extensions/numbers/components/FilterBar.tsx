// What narrows a list down: the text, a role and a lane of the champions, a stat of the items, the game mode that items
// and augments are from, a kind and a map of the units.
import type { FunctionComponent } from "preact";
import { type ListFilter, ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import { inOrder, wordFor } from "../../../lib/words";
import type { Chips } from "../state/address";
import type { Lane } from "../state/files";
import { STATS } from "../state/item-table";
import { listed } from "../state/lists";
import { modeName } from "../state/modes";
import { laterStats, statName } from "../state/names";
import type { NumbersState } from "../state/numbers";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: NumbersState;
}

/** the filters of the list that shows */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => (
  <ListFilters
    state={state}
    find={t(`find_${state.list.value.kind}`)}
    filters={filtersOf(t, state)}
  />
);

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

function filtersOf(t: Translate, state: NumbersState): ListFilter[] {
  /** one of them at a time */
  const filterBy = (id: keyof Chips, filter: Pick<ListFilter, "label" | "choices" | "look">) => ({
    id,
    ...filter,
    picked: [state.chips.value[id]].filter(Boolean),
    onPick: ([picked = ""]: string[]) => state.pickChip({ [id]: picked }),
  });
  switch (state.list.value.kind) {
    case "champions":
      return [
        filterBy("only", { label: t("filter_role"), choices: rolesIn(t, state), look: "chips" }),
        filterBy("lane", { label: t("lanes"), choices: lanesIn(t, state), look: "chips" }),
      ];
    case "items": {
      const stats = [...STATS, ...laterStats(listed(state).items, t)];
      const choices = stats.map((id) => ({ id, name: statName(id, t) }));
      return [
        filterBy("only", { label: t("filter_stat"), choices, look: "list" }),
        modeOf(t, state),
      ];
    }
    case "augments":
      return [modeOf(t, state)];
    case "units": {
      const { kinds, maps } = state.units;
      const choices = kinds.value.map((id) => ({ id, name: wordFor(t, "unit", id) }));
      const places = Object.entries(maps.value).map(([id, name]) => ({ id, name }));
      return [
        filterBy("only", { label: t("filter_type"), choices, look: "chips" }),
        filterBy("map", { label: t("maps"), choices: places, look: "list" }),
      ];
    }
    default:
      return [];
  }
}

/** the usual one is what shows while none is picked */
function modeOf(t: Translate, { listModes, listMode, pickMode, words }: NumbersState): ListFilter {
  const [usual, ...others] = listModes.value.map((id) => ({
    id,
    name: modeName(id, t, words.value),
  }));
  return {
    id: "mode",
    label: t("mode"),
    none: usual?.name,
    choices: others,
    picked: others.some(({ id }) => id === listMode.value) ? [listMode.value] : [],
    onPick: ([id = ""]) => pickMode(id),
  };
}

const ROLES = ["fighter", "tank", "mage", "assassin", "marksman", "support"];

function rolesIn(t: Translate, state: NumbersState) {
  const roles = state.champions.value.champions.flatMap((champion) => champion.roles);
  return inOrder(ROLES, roles.filter(Boolean)).map((id) => ({ id, name: wordFor(t, "role", id) }));
}

const LANES: Lane[] = ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"];

/** the client's own sign of a lane */
const signOf = (lane: Lane) =>
  `/lol/latest/plugins/rcp-fe-lol-static-assets/global/default/svg/position-${lane.toLowerCase()}.svg`;

/** the lanes to choose from, where the patch's files know them */
function lanesIn(t: Translate, state: NumbersState) {
  const all = [...state.championStats.value.values()].flatMap(({ positions = [] }) => positions);
  const lanes = inOrder(
    LANES,
    all.map(({ position }) => position),
  );
  return lanes.map((id) => ({ id, name: wordFor(t, "lane", id), icon: signOf(id) }));
}
