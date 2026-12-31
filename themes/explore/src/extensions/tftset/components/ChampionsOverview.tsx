// All champions of the set by what they cost, each with its traits.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { byCost, isFound } from "../state/lists";
import type { SetState } from "../state/tftset";
import { NothingFound } from "./NothingFound";
import { TileGroup } from "./TileGroup";

/** ChampionsOverview's props */
export interface ChampionsOverviewProps {
  t: Translate;
  state: SetState;
}

/** the filter finds a trait's champions too */
export const ChampionsOverview: FunctionComponent<ChampionsOverviewProps> = ({ t, state }) => {
  const groups = byCost(state.champions.value.filter((champion) => isFound(state, champion)));
  if (groups.length === 0) {
    return <NothingFound t={t} state={state} />;
  }
  return groups.map(({ id, things }) => (
    <TileGroup
      key={id}
      t={t}
      state={state}
      title={t("gold", { n: Number(id) })}
      kind="champions"
      things={things}
    />
  ));
};

if (import.meta.env.MODE === "development") {
  ChampionsOverview.displayName = "ChampionsOverview";
}
