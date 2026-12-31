// All weapons with their numbers (?show=numbers): in a table to sort, or a few side by side.
import type { FunctionComponent } from "preact";
import { ChoiceBar } from "../../../components/ChoiceBar";
import { NoMatch } from "../../../components/NoMatch";
import { NumberForms } from "../../../components/NumberForms";
import type { Translate } from "../../../lib/dict";
import type { TablePicks } from "../../../lib/number-pages";
import { comparedIn } from "../../../lib/number-table";
import type { AgentsState } from "../state/agents";
import { classesIn } from "../state/versions";
import { AT_FIRST, MOST_COMPARED, START } from "../state/weapon-table";
import { rowOf, weaponColumns } from "./columns";
import { FilterBar } from "./FilterBar";
import { killRows } from "./kill-row";

/** WeaponNumbers' props */
export interface WeaponNumbersProps {
  t: Translate;
  state: AgentsState;
}

/** what of the address shows the weapons side by side in place of the table */
const SIDE_BY_SIDE = "side";

/** the choice between both stands over them and does not move */
export const WeaponNumbers: FunctionComponent<WeaponNumbersProps> = ({ t, state }) => {
  const { sort = [], as: asked = [], compare = [] } = state.filters.value;
  const isSideBySide = asked.includes(SIDE_BY_SIDE);
  const all = state.lists.weapons.value.map((weapon) => rowOf(state, weapon));
  const found = new Set(state.found.value.map(({ thing }) => thing.id));
  // how many the table has put there
  const { length } = comparedIn(all, compare, MOST_COMPARED);
  const count = length > 0 ? ` (${length})` : "";

  function putInAddress({ sort: sorted, compare: compared }: Partial<TablePicks>) {
    if (sorted !== undefined) {
      state.pickFilter("sort", sorted ? [sorted] : []);
    }
    if (compared) {
      state.pickFilter("compare", compared);
    }
  }

  return (
    <>
      <div class="number-bar">
        <ChoiceBar
          label={t("numbers")}
          choices={[
            { id: "", name: t("all_weapons") },
            { id: SIDE_BY_SIDE, name: t("sideBySide") + count },
          ]}
          picked={isSideBySide ? SIDE_BY_SIDE : ""}
          onPick={(id) => state.openFilter("as", id ? [id] : [])}
        />
      </div>
      <NumberForms
        words={{
          name: t("filter_of"),
          sideBySide: t("sideBySide"),
          compare: (name) => t("compare", { name }),
          add: t("addWeapon"),
          best: t("best"),
        }}
        columns={weaponColumns(t)}
        things={state.isListed.value ? all : undefined}
        expected={classesIn(state.version).reduce((sum, one) => sum + one.count, 0)}
        found={state.isListed.value ? all.filter(({ key }) => found.has(key)) : undefined}
        start={START}
        picks={{ form: isSideBySide ? "side" : "table", sort: sort[0] ?? "", compare }}
        onPicks={putInAddress}
        onSides={() => state.openFilter("as", [SIDE_BY_SIDE])}
        linkTo={(key) => state.linkTo({ kind: "weapons", key })}
        look="is-wide"
        most={MOST_COMPARED}
        atFirst={AT_FIRST}
        moreOf={(compared) =>
          killRows(
            t,
            state,
            compared.map(({ weapon }) => weapon),
          )
        }
        filters={<FilterBar t={t} state={state} />}
        nothing={
          <NoMatch
            text={t("noMatch")}
            nearest={state.nearest.value}
            onNearest={state.type}
            clear={t("clear")}
            onClear={state.clearFilters}
          />
        }
      >
        <p class="about-text is-small">{t("tableAbout")}</p>
      </NumberForms>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  WeaponNumbers.displayName = "WeaponNumbers";
}
