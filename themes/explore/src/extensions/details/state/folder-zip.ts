// Downloading a whole folder: asks how large its zip is, then lets the browser fetch it.
import { t, tn } from "../../../api";
import { sizeText } from "../../../lib/rows";
import { askService, ServiceError } from "../../../lib/service";
import { zipUrl } from "../../../lib/zip-url";

/** what the server says about a zip before it is made */
interface ZipInfo {
  name: string;
  files: number;
  bytes: number;
}

const TOO_LARGE = 413;

/** starts the download of a folder's zip; gives the sentence to show: what is coming, or why not */
export async function downloadFolder(folder: string, signal: AbortSignal) {
  try {
    const zip = await askService<ZipInfo>(zipUrl(folder, "json"), signal);
    const link = document.createElement("a");
    link.href = zipUrl(folder);
    link.download = zip.name;
    link.click();
    const size = window.CD.formatSize(sizeText(zip.bytes));
    return t("details.sumSize", { items: tn("list.nFiles", zip.files), size });
  } catch (error) {
    const isTooLarge = error instanceof ServiceError && error.status === TOO_LARGE;
    return t(isTooLarge ? "details.folderTooLarge" : "details.folderFailed");
  }
}
