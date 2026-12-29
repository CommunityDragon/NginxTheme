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

/** a row for each level there is to reach; nothing when the files do not have it */
export const LevelTable: FunctionComponent<LevelTableProps> = ({ t, rules }) => {
  const { player, levels } = rules;
  if (!player) {
    return null;
  }
  const steps = levels.flatMap(({ level, experience }) =>
    typeof experience === "number" ? [{ next: level + 1, experience }] : [],
  );
  return (
    <ShopCard
      title={t("experience")}
      part="levels"
      aside={t("everyRound", { n: `+${player.experiencePerRound}` })}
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
          {steps.map(({ next, experience }) => (
            <tr key={next}>
              <th scope="row" class="num">
                {next}
              </th>
              <td class="num">{experience}</td>
              <td class="num">
                <b>{priceOf(experience, player)}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ShopCard>
  );
};

if (import.meta.env.MODE === "development") {
  LevelTable.displayName = "LevelTable";
}
