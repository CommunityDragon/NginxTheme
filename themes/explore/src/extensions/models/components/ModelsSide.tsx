// The side column: what the typed text leaves of the list that shows, to go from one to the next.
import type { FunctionComponent } from "preact";
import { ListSide } from "../../../components/ListSide";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import type { Unit } from "../state/files";
import type { ModelsState } from "../state/models";

/** ModelsSide's props */
export interface ModelsSideProps {
  t: Translate;
  state: ModelsState;
}

/** a row has a small picture and the name */
export const ModelsSide: FunctionComponent<ModelsSideProps> = ({ t, state }) => (
  <ListSide state={state} find={t("find")} sideOf={({ thing }) => rowOf(state, thing)} />
);

if (import.meta.env.MODE === "development") {
  ModelsSide.displayName = "ModelsSide";
}

const rowOf = ({ listShown }: ModelsState, { name, about, lang, picture }: Unit) => ({
  // two champions can have the same name
  name: listShown.value.hasTwins && about ? `${name} (${about})` : name,
  lang,
  picture: { source: smallPicture(picture, 80), look: listShown.value.tile.picture },
});
