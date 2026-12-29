// The experience each level takes, and the gold it takes to buy all of it.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { priceOf, type Rules } from "../state/rules";
import { ShopCard } from "./ShopCard";

/** LevelTable's props */
export interface LevelTableProps {
  t: Translate;
  rules: Rules;
}

/** a row for each level there is to reach */
export const LevelTable: FunctionComponent<LevelTableProps> = ({ t, rules }) => (
  <ShopCard
    title={t("experience")}
    part="levels"
    aside={t("everyRound", { n: `+${rules.player.experiencePerRound}` })}
  >
    <table class="shop-table">
      <thead>
        <tr>
          <th scope="col">{t("toLevel")}</th>
          <th scope="col">{t("experience")}</th>
          <th scope="col">{t("goldTitle")}</th>
        </tr>
      </thead>
      <tbody>
        {rules.levels
          .filter(({ experience }) => experience !== null)
          .map((level) => (
            <tr key={level.level}>
              <th scope="row" class="num">
                {level.level + 1}
              </th>
              <td class="num">{level.experience}</td>
              <td class="num">
                <b>{priceOf(level, rules)}</b>
              </td>
            </tr>
          ))}
      </tbody>
    </table>
  </ShopCard>
);

if (import.meta.env.MODE === "development") {
  LevelTable.displayName = "LevelTable";
}
