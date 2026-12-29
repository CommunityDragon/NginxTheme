// The side column: what the filters leave of the list that shows, to go from one to the next.
import type { FunctionComponent } from "preact";
import { ListSide } from "../../../components/ListSide";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import { tabOf } from "../state/address";
import type { FightersState } from "../state/fighters";
import type { Listed } from "../state/files";
import { langOf } from "../state/library";
import { iconPathOf, LOOKS } from "./things";

/** FightersSide's props */
export interface FightersSideProps {
  t: Translate;
  state: FightersState;
}

/** titles have no picture */
export const FightersSide: FunctionComponent<FightersSideProps> = ({ t, state }) => (
  <ListSide
    state={state}
    find={t(`find_${tabOf(state.picks.value.kind)}`)}
    sideOf={(listed: Listed) => ({
      name: listed.thing.name,
      lang: langOf(state, listed.thing.name),
      picture:
        listed.kind === "titles"
          ? undefined
          : {
              source: pictureOf(state.version, iconPathOf(listed), 80),
              look: LOOKS[listed.kind],
            },
    })}
  />
);

if (import.meta.env.MODE === "development") {
  FightersSide.displayName = "FightersSide";
}
