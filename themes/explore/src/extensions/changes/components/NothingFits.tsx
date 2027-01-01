// What stands in the place of a patch's changes when the filter leaves nothing of them.
import type { FunctionComponent } from "preact";
import { NoMatch } from "../../../components/NoMatch";
import type { Translate } from "../../../lib/dict";
import type { Changes } from "../state/changes";

/** NothingFits's props */
export interface NothingFitsProps {
  t: Translate;
  changes: Changes;
}

/** with the name that was probably meant */
export const NothingFits: FunctionComponent<NothingFitsProps> = ({ t, changes }) => (
  <NoMatch text={t("noMatch")} nearest={changes.nearest.value} onNearest={changes.type} />
);

if (import.meta.env.MODE === "development") {
  NothingFits.displayName = "NothingFits";
}
