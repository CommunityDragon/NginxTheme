// The side column: what the filters leave of the list that shows, to go from one to the next.
import type { FunctionComponent } from "preact";
import { ListSide } from "../../../components/ListSide";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { CollectionState } from "../state/collection";
import { langOf } from "../state/library";
import { LOOKS } from "./things";

/** CollectionSide's props */
export interface CollectionSideProps {
  t: Translate;
  state: CollectionState;
}

/** in the order of the list; a version without lists has nothing to find */
export const CollectionSide: FunctionComponent<CollectionSideProps> = ({ t, state }) =>
  state.isTooOld ? null : (
    <ListSide
      state={state}
      find={t("find")}
      sideOf={({ kind, thing: { name, levels } }) => ({
        name,
        lang: langOf(state, name),
        picture: {
          source: pictureOf(state.version, levels[0].icon ?? levels[0].picture, 80),
          look: LOOKS[kind],
        },
      })}
    />
  );

if (import.meta.env.MODE === "development") {
  CollectionSide.displayName = "CollectionSide";
}
