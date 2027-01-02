// A game-data view's loading line.
import type { FunctionComponent } from "preact";
import { t } from "../api";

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
