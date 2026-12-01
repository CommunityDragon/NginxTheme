// The selected file's buttons: open it in a viewer, download it, copy it.
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import type { FileActionLink } from "../state/file-actions";
import { PanelIcon } from "./PanelIcon";

/** FileActions's props */
export interface FileActionsProps {
  /** the file's raw URL */
  url: string;
  /** another extension's action for it: the primary button when there is one */
  action?: FileActionLink;
}

/** the selected file's buttons: an extension's action or Download first, then Download or Copy */
export const FileActions: FunctionComponent<FileActionsProps> = ({ url, action }) => (
  <div class="details-actions">
    {action ? (
      <>
        <a class="btn primary" href={action.href}>
          <PanelIcon name={action.icon} />
          {action.label}
        </a>
        <a class="btn" href={url} download="">
          <PanelIcon name="download" />
          {t("details.download")}
        </a>
      </>
    ) : (
      <>
        <a class="btn primary" href={url} download="">
          <PanelIcon name="download" />
          {t("details.download")}
        </a>
        <button type="button" class="btn" data-cp={url}>
          <PanelIcon name="copy" />
          {t("list.copy")}
        </button>
      </>
    )}
  </div>
);

if (import.meta.env.MODE === "development") {
  FileActions.displayName = "FileActions";
}
