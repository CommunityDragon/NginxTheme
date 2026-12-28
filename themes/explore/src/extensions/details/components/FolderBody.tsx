// The panel's body while no file is selected: "This folder".
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../../../api";
import type { FileActionLink } from "../state/file-actions";
import { PanelIcon } from "./PanelIcon";

/** FolderBody's props */
export interface FolderBodyProps {
  /** the folder's name */
  name: string;
  /** what it holds and when it changed, as a sentence */
  summary: string;
  /** its URL */
  url: string;
  /** another extension's action for the files in it */
  action?: FileActionLink;
  /** the button that downloads it (FolderDownload), where the server can */
  download?: ComponentChildren;
  /** its link block (LinkBlock) */
  link: ComponentChildren;
}

/** "This folder": shown while no file is selected */
export const FolderBody: FunctionComponent<FolderBodyProps> = ({
  name,
  summary,
  url,
  action,
  download,
  link,
}) => (
  <>
    <h3>{`${name}/`}</h3>
    <div class="sub num">{summary}</div>
    <div class="details-actions">
      {action && (
        <a class="btn primary" href={action.href}>
          <PanelIcon name={action.icon} />
          {action.label}
        </a>
      )}
      {download}
      <button type="button" class="btn" data-cp={url}>
        <PanelIcon name="copy" />
        {t("list.copy")}
      </button>
    </div>
    {link}
    <p class="hint" style="margin-top:22px">
      {t("details.hint")}
    </p>
  </>
);

if (import.meta.env.MODE === "development") {
  FolderBody.displayName = "FolderBody";
}
