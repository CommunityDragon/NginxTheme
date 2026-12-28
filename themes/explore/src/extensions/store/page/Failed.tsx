// The list of extensions could not be loaded: say so, and offer to try again.
import type { FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import { loadCatalogue } from "../state/catalogue";

export interface FailedProps {
  ext: PageExt;
}

export const Failed: FunctionComponent<FailedProps> = ({ ext }) => (
  <div class="store-empty" role="alert">
    <p>{ext.t("failed")}</p>
    <button type="button" class="btn" onClick={() => loadCatalogue(true)}>
      {ext.t("retry")}
    </button>
  </div>
);

if (import.meta.env.MODE === "development") {
  Failed.displayName = "Failed";
}
