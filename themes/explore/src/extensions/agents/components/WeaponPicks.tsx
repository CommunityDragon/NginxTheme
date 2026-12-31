// The weapons picked in the table, and the way to them side by side: it stays in view, however far down the table
// the last one was picked.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import { comparedIn, SIDE_BY_SIDE } from "../state/weapon-table";

/** WeaponPicks's props */
export interface WeaponPicksProps {
  t: Translate;
  state: AgentsState;
}

/** its room under the table is there from the start */
export const WeaponPicks: FunctionComponent<WeaponPicksProps> = ({ t, state }) => {
  const { compare = [] } = state.filters.value;
  const picked = comparedIn(state.lists.weapons.value, compare);
  return (
    <div class="weapon-picks" role="status">
      {picked.length > 0 && (
        <p>
          <span>{picked.map(({ name }) => name).join(" · ")}</span>
          <button
            type="button"
            class="btn primary"
            onClick={() => state.openFilter("as", [SIDE_BY_SIDE])}
          >
            {t("sideBySide")}
          </button>
        </p>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  WeaponPicks.displayName = "WeaponPicks";
}
