// How many copies of a champion of each cost there are, and what it sells for with one, two and three stars.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Rules } from "../state/rules";
import { CostSign } from "./CostSign";
import { ShopCard } from "./ShopCard";

/** CostTable's props */
export interface CostTableProps {
  t: Translate;
  rules: Rules;
}

/** a row for each cost, with the prices when the files have them */
export const CostTable: FunctionComponent<CostTableProps> = ({ t, rules }) => {
  const prices = rules.costs[0]?.sellsFor;
  return (
    <ShopCard title={t(prices ? "copiesAndPrices" : "copies")} part="costs">
      <table class="shop-table">
        <thead>
          <tr>
            <th scope="col">{t("cost")}</th>
            <th scope="col">{t("copies")}</th>
            {prices?.map((_, index) => (
              <th key={`${index}`} scope="col" title={t("starsN", { n: index + 1 })}>
                {"★".repeat(index + 1)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rules.costs.map(({ cost, copies, sellsFor }) => (
            <tr key={cost}>
              <th scope="row">
                <CostSign t={t} cost={cost} />
              </th>
              <td class="num">
                <b>{copies ?? "–"}</b>
              </td>
              {sellsFor?.map((price, index) => (
                <td key={`${index}`} class="num">
                  {price}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ShopCard>
  );
};

if (import.meta.env.MODE === "development") {
  CostTable.displayName = "CostTable";
}
