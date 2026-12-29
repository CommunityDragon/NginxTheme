// The side column: what the filters leave of the list that shows, to go from one to the next.
import type { FunctionComponent } from "preact";
import { ListSide } from "../../../components/ListSide";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import { langOf } from "../state/library";
import type { SkinsState } from "../state/skins";
import { findOf } from "./FilterBar";
import { LOOKS, smallPathOf } from "./things";

/** SkinsSide's props */
export interface SkinsSideProps {
  t: Translate;
  state: SkinsState;
}

/** in the order of the list */
export const SkinsSide: FunctionComponent<SkinsSideProps> = ({ t, state }) => (
  <ListSide
    state={state}
    find={findOf(t, state)}
    sideOf={(listed) => ({
      name: listed.thing.name,
      lang: langOf(state, listed.thing.name),
      picture: {
        source: pictureOf(state.version, smallPathOf(state, listed), 80),
        look: LOOKS[listed.kind],
      },
    })}
  />
);

if (import.meta.env.MODE === "development") {
  SkinsSide.displayName = "SkinsSide";
}
