// All pictures or all screens that the filters leave, under a heading for each game mode.
import type { FunctionComponent } from "preact";
import { Shelves } from "../../../components/Shelves";
import type { InterfaceState } from "../state/interface";
import { modeName } from "../state/lists";
import { layoutOf } from "./tiles";

/** Overview's props */
export interface OverviewProps {
  state: InterfaceState;
}

/** more than a page has room for */
const BLANKS = 80;

/** what belongs to no mode is the game's own, and stands first */
export const Overview: FunctionComponent<OverviewProps> = ({ state }) => {
  const { t, game } = state;
  const { kind } = state.picks.value;
  const [picked = game] = state.filters.value.game ?? [];
  return (
    <Shelves
      state={state}
      shelves={state.groups.value}
      blanks={() => [{ id: "", kind, things: Array.from({ length: BLANKS }, () => undefined) }]}
      layoutOf={(shown) => layoutOf(state, shown)}
      nameOf={({ id }) => modeName(t, id) || t(`game_${picked}`)}
      none={t("noMatch")}
      clear={t("clear")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}
