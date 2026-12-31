// What stands in the place of the champions, items, runes, augments or units when the filter leaves nothing of them.
import type { FunctionComponent } from "preact";
import { NoMatch } from "../../../components/NoMatch";
import type { Translate } from "../../../lib/dict";
import { nearestIn } from "../state/lists";
import type { NumbersState } from "../state/numbers";

/** NothingFound's props */
export interface NothingFoundProps {
  t: Translate;
  state: NumbersState;
}

/** with the name that was probably meant */
export const NothingFound: FunctionComponent<NothingFoundProps> = ({ t, state }) => (
  <NoMatch
    text={t("noMatch")}
    nearest={nearestIn(state)}
    onNearest={(name) => {
      state.filter.value = name;
    }}
  />
);

if (import.meta.env.MODE === "development") {
  NothingFound.displayName = "NothingFound";
}
