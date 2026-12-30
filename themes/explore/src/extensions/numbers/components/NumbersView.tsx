// The view's main column: all things of a kind, a champion, or one item, rune or augment.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { NumbersState } from "../state/numbers";
import { ChampionPage } from "./ChampionPage";
import { Overview } from "./Overview";
import { ThingPage } from "./ThingPage";
import { TopBar } from "./TopBar";
import { UnitGrid } from "./UnitGrid";

/** NumbersView's props */
export interface NumbersViewProps {
  t: Translate;
  state: NumbersState;
}

/** everything in #center */
export const NumbersView: FunctionComponent<NumbersViewProps> = ({ t, state }) => (
  <>
    <TopBar t={t} state={state} />
    <Page t={t} state={state} />
  </>
);

if (import.meta.env.MODE === "development") {
  NumbersView.displayName = "NumbersView";
}

function Page({ t, state }: NumbersViewProps) {
  const { kind, key } = state.picks.value;
  if (kind === "units") {
    return <UnitGrid t={t} state={state} />;
  }
  if (key === "") {
    return <Overview t={t} state={state} />;
  }
  return kind === "champions" ? (
    <ChampionPage t={t} state={state} />
  ) : (
    <ThingPage t={t} state={state} />
  );
}
