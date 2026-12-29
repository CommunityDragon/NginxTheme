// What a champion costs, as a number with the game's colour for it.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { COST_COLORS } from "../../../lib/tft-costs";

/** CostSign's props */
export interface CostSignProps {
  t: Translate;
  cost: number;
}

/** read out as "4 gold" */
export const CostSign: FunctionComponent<CostSignProps> = ({ t, cost }) => (
  <span class="cost-sign num" title={t("gold", { n: cost })}>
    <i class="cost-dot" style={{ background: COST_COLORS[cost] }} />
    {cost}
  </span>
);

if (import.meta.env.MODE === "development") {
  CostSign.displayName = "CostSign";
}
