// The pool's cost filter beside the frame's tabs: All, then a tab per cost with its colour's dot.
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import { COST } from "../../state/colors";

export interface Props {
  /** the chosen cost (0: All) */
  cost: number;
  /** picks a cost */
  onChange: (cost: number) => void;
}

export const CostTabs: FunctionComponent<Props> = ({ cost, onChange }) => (
  <div class="tabs" role="tablist">
    {[0, 1, 2, 3, 4, 5].map((c) => (
      <button
        type="button"
        role="tab"
        aria-selected={cost === c}
        class={cost === c ? "on" : ""}
        onClick={() => onChange(c)}
      >
        {c ? (
          <>
            <i class="cost-dot" style={{ "--cc": COST[c] }} />
            {c}
          </>
        ) : (
          t("tftplan.all")
        )}
      </button>
    ))}
  </div>
);

if (import.meta.env.MODE === "development") CostTabs.displayName = "CostTabs";
