// All weapons with their numbers (?show=numbers): in a table to sort, or a few side by side.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import { nextOrder, orderIn, SIDE_BY_SIDE, sortOf, WEAPON_NUMBERS } from "../state/weapon-table";
import { ChoiceBar } from "./ChoiceBar";
import { columnName } from "./columns";
import { FilterBar } from "./FilterBar";
import { WeaponComparison } from "./WeaponComparison";
import { WeaponPicks } from "./WeaponPicks";
import { WeaponTable } from "./WeaponTable";

/** WeaponNumbers' props */
export interface WeaponNumbersProps {
  t: Translate;
  state: AgentsState;
}

/** the choice between both stands over them and does not move */
export const WeaponNumbers: FunctionComponent<WeaponNumbersProps> = ({ t, state }) => {
  const { sort, as: asked = [], compare = [] } = state.filters.value;
  const isSideBySide = asked.includes(SIDE_BY_SIDE);
  const order = orderIn(sort);
  // how many the table has put there
  const count = compare.length > 0 ? ` (${compare.length})` : "";

  return (
    <>
      <div class="weapon-bar">
        <ChoiceBar
          label={t("numbers")}
          choices={[
            { id: "", name: t("all_weapons") },
            { id: SIDE_BY_SIDE, name: t("sideBySide") + count },
          ]}
          picked={isSideBySide ? SIDE_BY_SIDE : ""}
          onPick={(id) => state.openFilter("as", id ? [id] : [])}
        />
        {!isSideBySide && (
          <FilterSelect
            label={t("sortBy")}
            choices={WEAPON_NUMBERS.map(({ id }) => ({ id, name: columnName(t, id) }))}
            picked={order.id}
            onPick={(id) => {
              const pressed = WEAPON_NUMBERS.find((number) => number.id === id);
              if (pressed) {
                state.pickFilter("sort", sortOf(nextOrder(order, pressed)));
              }
            }}
            isAlwaysPicked
          />
        )}
      </div>
      {isSideBySide ? (
        <WeaponComparison t={t} state={state} />
      ) : (
        <>
          <FilterBar t={t} state={state} />
          <WeaponTable t={t} state={state} order={order} />
          <WeaponPicks t={t} state={state} />
        </>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  WeaponNumbers.displayName = "WeaponNumbers";
}
