// The gold of each round, and on top of it for a streak.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { type Rules, roundName } from "../state/rules";
import { ShopCard } from "./ShopCard";

/** IncomeCard's props */
export interface IncomeCardProps {
  t: Translate;
  rules: Rules;
}

const isSame = (one: number[], other: number[]) => one.join() === other.join();

/** streaks of wins and losses pay the same in most sets: then they are one row. Nothing when the files do
 *  not have them */
export const IncomeCard: FunctionComponent<IncomeCardProps> = ({ t, rules }) => {
  if (!rules.income) {
    return null;
  }
  const { rounds, wins, losses } = rules.income;
  const inARow = (index: number) => String(index + 1);
  return (
    <ShopCard title={t("goldTitle")} part="income">
      {rounds && (
        <Strip
          title={t("rounds")}
          amounts={rounds}
          nameOf={(index) => roundName(index, rules.stages)}
        />
      )}
      {isSame(wins, losses) ? (
        <Strip title={`${t("winStreak")} / ${t("lossStreak")}`} amounts={wins} nameOf={inARow} />
      ) : (
        <>
          <Strip title={t("winStreak")} amounts={wins} nameOf={inARow} />
          <Strip title={t("lossStreak")} amounts={losses} nameOf={inARow} />
        </>
      )}
    </ShopCard>
  );
};

if (import.meta.env.MODE === "development") {
  IncomeCard.displayName = "IncomeCard";
}

/** Strip's props */
interface StripProps {
  title: string;
  /** the last one is for everything after it too */
  amounts: number[];
  nameOf: (index: number) => string;
}

function Strip({ title, amounts, nameOf }: StripProps) {
  return (
    <div class="gold-strip">
      <h4>{title}</h4>
      <dl>
        {amounts.map((amount, index) => (
          <div key={`${index}`}>
            <dt class="num">{nameOf(index) + (index === amounts.length - 1 ? "+" : "")}</dt>
            <dd class="num">{amount}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
