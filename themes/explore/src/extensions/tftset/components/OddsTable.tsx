// How likely a slot of the shop has a champion of each cost: a row for each level. The strongest cost of a
// level is filled with its colour.
import { Fragment, type FunctionComponent } from "preact";
import { inPercent } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { COST_COLORS } from "../../../lib/tft-costs";
import type { Rules } from "../state/rules";
import { CostSign } from "./CostSign";
import { ShopCard } from "./ShopCard";

/** OddsTable's props */
export interface OddsTableProps {
  t: Translate;
  rules: Rules;
  /** the level and the cost a champion is looked for with */
  picked?: { level: number; cost: number };
}

/** levels that nobody reaches with experience stand below a line that says so */
export const OddsTable: FunctionComponent<OddsTableProps> = ({ t, rules, picked }) => {
  const { levels, costs, player } = rules;
  const most = player?.maxLevel ?? levels.length;
  return (
    <ShopCard title={t("shopOdds")} part="odds">
      <table class="shop-table odds-table">
        <thead>
          <tr>
            <th scope="col">{t("level")}</th>
            {costs.map(({ cost }) => (
              <th key={cost} scope="col">
                <CostSign t={t} cost={cost} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {levels.map(({ level, odds }) => (
            <Fragment key={level}>
              {level === most + 1 && (
                <tr class="odds-table__line">
                  <th colSpan={costs.length + 1}>{t("aboveMax")}</th>
                </tr>
              )}
              <tr class={level > most ? "is-above" : undefined}>
                <th scope="row" class="num">
                  {level}
                </th>
                {costs.map(({ cost }) => (
                  <Odds
                    key={cost}
                    cost={cost}
                    odds={odds}
                    isPicked={picked?.level === level && picked.cost === cost}
                  />
                ))}
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </ShopCard>
  );
};

if (import.meta.env.MODE === "development") {
  OddsTable.displayName = "OddsTable";
}

function Odds({ cost, odds, isPicked }: { cost: number; odds: number[]; isPicked: boolean }) {
  const chance = odds[cost - 1] ?? 0;
  const isBest = chance > 0 && chance === Math.max(...odds);
  const look = [isBest && "is-best", chance === 0 && "is-none", isPicked && "is-picked"];
  return (
    <td>
      <span
        class={["num", ...look.filter(Boolean)].join(" ")}
        style={{ "--cost": COST_COLORS[cost] }}
      >
        {chance === 0 ? "–" : inPercent(chance)}
      </span>
    </td>
  );
}
