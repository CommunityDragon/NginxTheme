// A game-data view's loading line. layout.css keeps the view box's placeholder height while this
// is all it holds (#vwroot:has(> .vh + .vwait)).
import type { FunctionComponent } from "preact";
import { t } from "../../core/i18n";

/** ViewLoading takes no props */
export type Props = Record<string, never>;

/** the busy "Loading" line */
export const ViewLoading: FunctionComponent<Props> = () => (
  <p class="vwait" aria-busy="true">
    {t("search.loading")}
  </p>
);

if (import.meta.env.MODE === "development") ViewLoading.displayName = "ViewLoading";
