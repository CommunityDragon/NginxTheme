// The pool's cost filter in the row over the planner: All, then a tab per cost with its colour's dot, and beside them
// which set this is.
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../../../api";
import { KindBar } from "../../../components/KindBar";
import { costColor } from "../../../lib/tft-costs";

/** CostTabs's props */
export interface CostTabsProps {
  /** the costs of the set's units, the lowest first; none before they are known */
  costs: number[];
  /** the chosen cost (0: All) */
  cost: number;
  /** picks a cost */
  onChange: (cost: number) => void;
  /** what the units are from */
  children?: ComponentChildren;
}

/** as high before the units are there */
export const CostTabs: FunctionComponent<CostTabsProps> = ({ costs, cost, onChange, children }) => (
  <KindBar
    kinds={[{ id: "0", title: t("tftplan.all") }, ...costs.map(tabOf)]}
    shown={String(cost)}
    onShow={(id) => onChange(Number(id))}
  >
    <p class="team-plan__set">{children}</p>
  </KindBar>
);

if (import.meta.env.MODE === "development") {
  CostTabs.displayName = "CostTabs";
}

const tabOf = (cost: number) => ({
  id: String(cost),
  title: (
    <>
      <i class="cost-dot" style={{ "--cc": costColor(cost) }} />
      {cost}
    </>
  ),
});
