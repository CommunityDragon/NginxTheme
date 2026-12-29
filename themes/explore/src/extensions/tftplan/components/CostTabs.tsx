// The pool's cost filter beside the frame's tabs: All, then a tab per cost with its colour's dot.
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { COST_COLORS } from "../../../lib/tft-costs";

/** CostTabs's props */
export interface CostTabsProps {
  /** the chosen cost (0: All) */
  cost: number;
  /** picks a cost */
  onChange: (cost: number) => void;
}

/** the pool's cost filter: All, then one tab per cost */
export const CostTabs: FunctionComponent<CostTabsProps> = ({ cost, onChange }) => (
  <div class="tabs" role="tablist">
    {[0, 1, 2, 3, 4, 5].map((tabCost) => (
      <button
        type="button"
        role="tab"
        aria-selected={cost === tabCost}
        class={cost === tabCost ? "on" : ""}
        onClick={() => onChange(tabCost)}
      >
        {tabCost ? (
          <>
            <i class="cost-dot" style={{ "--cc": COST_COLORS[tabCost] }} />
            {tabCost}
          </>
        ) : (
          t("tftplan.all")
        )}
      </button>
    ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  CostTabs.displayName = "CostTabs";
}
