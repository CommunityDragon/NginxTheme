// The ranks of an ability, to pick one.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";

/** RankTabs' props */
export interface RankTabsProps {
  t: Translate;
  ranks: number;
  /** the picked one, counted from 1 */
  rank: number;
  onPick: (rank: number) => void;
}

/** a button for each */
export const RankTabs: FunctionComponent<RankTabsProps> = ({ t, ranks, rank, onPick }) => (
  <div class="tabs rank-tabs" role="group" aria-label={t("rank")}>
    {Array.from({ length: ranks }, (_, index) => index + 1).map((one) => (
      <button
        key={one}
        type="button"
        class={one === rank ? "on num" : "num"}
        aria-pressed={one === rank}
        title={t("rankN", { rank: one })}
        onClick={() => onPick(one)}
      >
        {one}
      </button>
    ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  RankTabs.displayName = "RankTabs";
}
