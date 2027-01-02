// A game-data view's failure: a missing file or a failed request. Says what failed and links the
// folder's plain listing.
import type { FunctionComponent } from "preact";
import { t } from "../api";
import { HttpError } from "../lib/http-error";

/** ViewError's props */
export interface ViewErrorProps {
  /** what was thrown: an HttpError names the file and status, anything else shows "?" */
  error: unknown;
  /** the folder that the view reads */
  folder: string;
}

const fileNameOf = (url: string) => decodeURIComponent(url.split("/").pop() || url);

/** the failure line with a link to the plain listing */
export const ViewError: FunctionComponent<ViewErrorProps> = ({ error, folder }) => {
  const httpError = error instanceof HttpError ? error : null;
  return (
    <div class="view-error" role="alert">
      <b>
        {t("champion.err", {
          f: httpError ? fileNameOf(httpError.url) : "?",
          s: httpError && httpError.status > 0 ? httpError.status : "-",
        })}
      </b>
      <a class="text-link" href={folder}>
        {t("champion.plain")}
      </a>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ViewError.displayName = "ViewError";
}
