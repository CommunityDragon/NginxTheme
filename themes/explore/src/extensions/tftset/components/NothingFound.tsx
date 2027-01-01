// What stands in the place of the champions, traits, items or augments when the filter leaves nothing of them.
import type { FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { NoMatch } from "../../../components/NoMatch";
import type { Translate } from "../../../lib/dict";
import { nearestIn } from "../state/lists";
import type { SetState } from "../state/tftset";

/** NothingFound's props */
export interface NothingFoundProps {
  t: Translate;
  state: SetState;
}

/** with the name that was probably meant, and the way back to the whole list */
export const NothingFound: FunctionComponent<NothingFoundProps> = ({ t, state }) => (
  <NoMatch
    text={t("noMatch")}
    nearest={nearestIn(state)}
    onNearest={state.type}
    clear={siteText("sheet.clear")}
    onClear={state.clearFilters}
  />
);

if (import.meta.env.MODE === "development") {
  NothingFound.displayName = "NothingFound";
}
