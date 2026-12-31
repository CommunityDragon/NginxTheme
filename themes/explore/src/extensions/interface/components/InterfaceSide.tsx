// The side column: what the filters leave of the list that shows, to go from one to the next.
import type { FunctionComponent } from "preact";
import { ListSide } from "../../../components/ListSide";
import { interfaceFile } from "../../../lib/interface-url";
import { smallPicture } from "../../../lib/small-picture";
import type { InterfaceState } from "../state/interface";
import { NAMES_IN } from "./tiles";

/** InterfaceSide's props */
export interface InterfaceSideProps {
  state: InterfaceState;
}

/** in the order of the list; a version without files has nothing to find */
export const InterfaceSide: FunctionComponent<InterfaceSideProps> = ({ state }) => {
  const { t, folder, hasNone } = state;
  if (!folder || hasNone.value) {
    return null;
  }
  return (
    <ListSide
      state={state}
      find={t(`find_${state.picks.value.kind}`)}
      sideOf={({ thing }) => {
        const picture = "sheet" in thing ? thing.id : thing.picture;
        return {
          name: thing.name,
          lang: NAMES_IN,
          picture: {
            source: picture && smallPicture(interfaceFile(folder, `${picture}.png`), 80),
            look: "is-checked",
          },
        };
      }}
    />
  );
};

if (import.meta.env.MODE === "development") {
  InterfaceSide.displayName = "InterfaceSide";
}
