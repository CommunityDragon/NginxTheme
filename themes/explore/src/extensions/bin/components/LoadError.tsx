// The tree's place when the .bin.json did not load: why, and a way on.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";

/** LoadError's props */
export interface LoadErrorProps {
  /** the extension's strings */
  t: Translate;
  /** why the .bin.json did not load: its HTTP status, 0 offline, -1 unreadable */
  status: number;
  /** the .bin is not in the folder either */
  gone: boolean;
  /** the .bin's file name */
  file: string;
  /** the .bin's URL */
  bin: string;
}

/** no .bin.json: when the .bin itself is gone too (a mistyped ?bin=, a file gone in this patch),
 *  say so and lead back to the folder rather than offer a download that 404s */
export const LoadError: FunctionComponent<LoadErrorProps> = ({ t, status, gone, file, bin }) =>
  gone ? (
    <div class="empty">
      {t("absent", { f: file })}
      <br />
      <a class="btn" style="margin-top:14px" href={window.CD.pathname}>
        <Icon name="folder" class="sm" />
        {t("openFolder")}
      </a>
    </div>
  ) : (
    <div class="empty">
      {t(status === 404 ? "missing" : "failed", {
        f: status === 404 ? file : `${file}.json`,
      })}
      <br />
      <a class="btn" style="margin-top:14px" href={bin} download="">
        <Icon name="download" class="sm" />
        {t("download", { f: file })}
      </a>
    </div>
  );

if (import.meta.env.MODE === "development") {
  LoadError.displayName = "LoadError";
}
