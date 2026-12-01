// The BIN viewer's buttons in the core pathbar: copy this view's link, open the JSON.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";

/** PathActions's props */
export interface PathActionsProps {
  /** the extension's strings */
  t: Translate;
  /** the .bin.json's URL */
  jsonUrl: string;
}

/** the pathbar's actions: copy this view's link (data-link, handled on the pathbar), open the
 *  JSON */
export const PathActions: FunctionComponent<PathActionsProps> = ({ t, jsonUrl }) => (
  <>
    <button type="button" class="toolbar-button" data-link="">
      <Icon name="link" class="sm" />
      {t("copyLink")}
    </button>
    <a class="toolbar-button" href={jsonUrl} target="_blank" rel="noopener">
      <Icon name="ext" class="sm" />
      {t("openJson")}
    </a>
  </>
);

if (import.meta.env.MODE === "development") {
  PathActions.displayName = "PathActions";
}
