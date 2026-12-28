// "Download folder": the open folder with everything in it as one zip file.
import { useSignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { type PageExt, t } from "../../../api";
import { downloadFolder } from "../state/folder-zip";
import { PanelIcon } from "./PanelIcon";

/** FolderDownload's props */
export interface FolderDownloadProps {
  /** the folder's address (CD.pathname) */
  folder: string;
  toast: PageExt["toast"];
  /** aborted when the extension turns off */
  signal: AbortSignal;
}

/** the button; it waits while the server counts the folder's files */
export const FolderDownload: FunctionComponent<FolderDownloadProps> = ({
  folder,
  toast,
  signal,
}) => {
  const isCounting = useSignal(false);
  return (
    <button
      type="button"
      class="btn"
      aria-busy={isCounting.value}
      onClick={async () => {
        if (isCounting.value) {
          return;
        }
        isCounting.value = true;
        toast(await downloadFolder(folder, signal));
        isCounting.value = false;
      }}
    >
      <PanelIcon name="download" />
      {t("details.folderZip")}
    </button>
  );
};

if (import.meta.env.MODE === "development") {
  FolderDownload.displayName = "FolderDownload";
}
