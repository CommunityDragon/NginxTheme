// The view's column: a list of champions, items, runes, augments or units, and one of them in a sheet over it.
import type { FunctionComponent } from "preact";
import { ThingSheet } from "../../../components/ThingSheet";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { sheetOf } from "../../../lib/thing-steps";
import type { Kind } from "../state/address";
import type { NumbersState } from "../state/numbers";
import { ChampionPage } from "./ChampionPage";
import { ItemPicker } from "./ItemPicker";
import { Overview } from "./Overview";
import { ThingPage } from "./ThingPage";
import { TopBar } from "./TopBar";
import { UnitGrid } from "./UnitGrid";
import { UnitPage } from "./UnitPage";

/** NumbersView's props */
export interface NumbersViewProps {
  t: Translate;
  state: NumbersState;
}

/** everything in the sheet; the lists slide from one to the next */
export const NumbersView: FunctionComponent<NumbersViewProps> = ({ t, state }) => {
  const { kind } = state.list.value;
  return (
    <>
      <TopBar t={t} state={state} />
      <div key={kind} class="view-page">
        {kind === "units" ? <UnitGrid t={t} state={state} /> : <Overview t={t} state={state} />}
      </div>
      <ThingSheet
        {...sheetOf<Kind>({ ...state, shown: state.inSheet })}
        name={t(state.picks.value.kind)}
        tools={<VersionSelect label={t("patch")} state={state} />}
      >
        <Page t={t} state={state} />
      </ThingSheet>
      <ItemPicker t={t} state={state} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  NumbersView.displayName = "NumbersView";
}

function Page({ t, state }: NumbersViewProps) {
  switch (state.picks.value.kind) {
    case "champions":
      return <ChampionPage t={t} state={state} />;
    case "units":
      return <UnitPage t={t} state={state} />;
    default:
      return <ThingPage t={t} state={state} />;
  }
}
