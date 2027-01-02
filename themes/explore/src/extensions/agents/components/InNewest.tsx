// Said in an older version where the newest one tells what every version changed, with the way there.

import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { NEWEST } from "../../../lib/match-numbers";
import { pageAddress } from "../../../lib/page-address";

/** InNewest's props */
export interface InNewestProps {
  t: Translate;
}

/** the same page there: its address has what this one shows */
export const InNewest: FunctionComponent<InNewestProps> = ({ t }) => (
  <div class="numbers-card moments-notice">
    <p class="about-text">{t("historyElsewhere")}</p>
    <a class="btn" href={`/${NEWEST}/${pageAddress.now().search}`}>
      {t("toNewest")}
    </a>
  </div>
);

if (import.meta.env.MODE === "development") {
  InNewest.displayName = "InNewest";
}
