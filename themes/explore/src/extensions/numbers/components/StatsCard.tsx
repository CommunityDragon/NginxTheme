// The stats a champion has with the build, as the game's own panel has them.
import type { FunctionComponent } from "preact";
import { StatGrid } from "../../../components/StatGrid";
import type { Translate } from "../../../lib/dict";
import { textLang } from "../state/files";
import { statCells, statName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import type { Stats } from "../state/stats";
import { STATS_STEPS } from "../state/steps";
import { History } from "./History";
import { NumberField } from "./NumberField";
import { StatsSince } from "./SincePart";

/** StatsCard's props */
export interface StatsCardProps {
  t: Translate;
  state: NumbersState;
  stats: Stats;
  /** "Mana" or "Energy" in the game's words; none for a champion without */
  resource?: string;
}

/** a cell for each stat, and what runes and buffs add */
export const StatsCard: FunctionComponent<StatsCardProps> = ({ t, state, stats, resource }) => {
  const { abilityPower, attackDamage } = state.build.value;
  return (
    <section class="numbers-card">
      <StatGrid
        stats={statCells(stats, resource).map(({ id, name, and, value, bonus }) => ({
          id,
          name: (name || statName(id, t)) + (and ? ` | ${statName(and, t)}` : ""),
          lang: name && textLang,
          value,
          aside: bonus,
        }))}
      />
      <div class="numbers-fields">
        <span class="numbers-fields__title">{t("extra")}</span>
        <NumberField
          label={statName("abilityPower", t)}
          value={abilityPower}
          onChange={(value) => state.setBuild({ abilityPower: value })}
        />
        <NumberField
          label={statName("attackDamage", t)}
          value={attackDamage}
          onChange={(value) => state.setBuild({ attackDamage: value })}
        />
      </div>
      <div class="ability-card__more">
        <History t={t} state={state} of={STATS_STEPS} />
      </div>
      <StatsSince t={t} state={state} />
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  StatsCard.displayName = "StatsCard";
}
