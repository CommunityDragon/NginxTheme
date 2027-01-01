// What a match has for everybody: the odds of the shop and how likely a champion turns up in it, copies
// and prices, experience, gold and rounds.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { rulesFile } from "../state/files";
import { BLANK_RULES } from "../state/rules";
import type { SetState } from "../state/tftset";
import { ChampionPicker } from "./ChampionPicker";
import { CostTable } from "./CostTable";
import { IncomeCard } from "./IncomeCard";
import { LevelTable } from "./LevelTable";
import { OddsTable } from "./OddsTable";
import { RollCard } from "./RollCard";
import { RoundTable } from "./RoundTable";

/** ShopPage's props */
export interface ShopPageProps {
  t: Translate;
  state: SetState;
}

/** the same cards before the files are there, empty and as high */
export const ShopPage: FunctionComponent<ShopPageProps> = ({ t, state }) => {
  const isThere = state.listStatus.value === "done";
  const rules = (isThere && state.rules.value) || BLANK_RULES;
  const { level } = state.roll.value;
  const cost = state.sought.value?.cost;
  // League's first files do not say how many copies of a champion there are
  const hasCopies = !isThere || state.hasCopies.value;

  return (
    <>
      <div class={isThere ? "shop" : "shop is-blank"} aria-busy={!isThere}>
        <div class="shop__column">
          {hasCopies && <RollCard t={t} state={state} rules={rules} />}
          <RoundTable t={t} version={state.version} rules={rules} />
          <IncomeCard t={t} rules={rules} />
        </div>

        <div class="shop__column">
          <OddsTable t={t} rules={rules} picked={cost ? { level, cost } : undefined} />
          {hasCopies && <CostTable t={t} rules={rules} />}
          <LevelTable t={t} rules={rules} />
        </div>
      </div>
      <a class="chip shop__file" href={rulesFile(state.version)} title={t("file")}>
        JSON
      </a>
      <ChampionPicker t={t} state={state} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ShopPage.displayName = "ShopPage";
}
