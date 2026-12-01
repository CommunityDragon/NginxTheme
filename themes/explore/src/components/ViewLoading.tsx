// A game-data view's loading line. layout.css keeps the view box's placeholder height while this
// is all it holds (#vwroot:has(> .view-frame__header + .view-loading)).
import type { FunctionComponent } from "preact";
import { t } from "../core/i18n";

/** ViewLoading takes no props */
export type ViewLoadingProps = Record<string, never>;

/** the busy "Loading" line */
export const ViewLoading: FunctionComponent<ViewLoadingProps> = () => (
  <p class="view-loading" aria-busy="true">
    {t("search.loading")}
  </p>
);

if (import.meta.env.MODE === "development") {
  ViewLoading.displayName = "ViewLoading";
}
