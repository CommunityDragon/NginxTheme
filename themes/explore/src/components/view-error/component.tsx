// A game-data view's failure: a missing file or a failed request. Says what failed and links the
// folder's plain listing.
import type { FunctionComponent } from "preact";
import { t } from "../../core/i18n";
import { plain } from "../../lib/game-data";
import { HttpErr } from "../../lib/localized";

export interface Props {
  /** what was thrown: an HttpErr names the file and status, anything else shows "?" */
  error: unknown;
}

const base = (u: string) => decodeURIComponent(u.split("/").pop() || u);

export const ViewError: FunctionComponent<Props> = ({ error }) => {
  const h = error instanceof HttpErr ? error : null;
  return (
    <div class="vfail" role="alert">
      <b>
        {t("champion.err", {
          f: h ? base(h.u) : "?",
          s: h && h.s > 0 ? h.s : "-",
        })}
      </b>
      <a class="lnk" href={plain()}>
        {t("champion.plain")}
      </a>
    </div>
  );
};

if (import.meta.env.MODE === "development") ViewError.displayName = "ViewError";
