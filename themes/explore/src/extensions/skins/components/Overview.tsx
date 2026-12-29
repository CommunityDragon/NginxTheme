// All things of a list that the filters leave, the newest first and under their headings.
import type { FunctionComponent } from "preact";
import { Shelves } from "../../../components/Shelves";
import type { Translate } from "../../../lib/dict";
import type { SkinsState } from "../state/skins";
import { groupName } from "./texts";
import { layoutOf } from "./things";

/** Overview's props */
export interface OverviewProps {
  t: Translate;
  state: SkinsState;
}

/** more than a page has room for */
const BLANKS = 80;

/** what is new is not known before the list is there: its heading is empty until then */
export const Overview: FunctionComponent<OverviewProps> = ({ t, state }) => {
  const { kind: list } = state.picks.value;
  return (
    <Shelves
      state={state}
      shelves={state.groups.value}
      blanks={() => [
        { id: "", kind: list, things: Array.from({ length: BLANKS }, () => undefined) },
      ]}
      layoutOf={(kind) => layoutOf(t, state, kind)}
      nameOf={({ id }) => (id === "" ? "" : groupName(t, state, id))}
      none={t("noMatch")}
      clear={t("clear")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}
