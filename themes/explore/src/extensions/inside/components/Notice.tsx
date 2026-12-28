// Why there are no files to show, and what helps.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { SEARCHABLE } from "../../../lib/inside-url";
import { type Search, type Status, searchOn } from "../state/search";

/** Notice's props */
export interface NoticeProps {
  /** the extension's strings */
  t: Translate;
  /** the page's search */
  search: Search;
}

/** the text of each way a search ends without files */
const TEXTS: Partial<Record<Status, string>> = {
  short: "short",
  missing: "missing",
  crowded: "crowded",
  failed: "failed",
};

/** too few letters, nothing found, or no answer */
export const Notice: FunctionComponent<NoticeProps> = ({ t, search }) => {
  const status = search.status.value;
  const text = TEXTS[status] || (search.query.value.path.trim() ? "noneHere" : "none");
  return (
    <div class="empty inside-notice" role="status">
      <p>{t(text)}</p>
      {remedy(t, search, text)}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}

function remedy(t: Translate, search: Search, text: string) {
  switch (text) {
    case "missing": {
      const latest = `${search.patch.split("/")[0]}/latest`;
      return (
        <a
          class="btn"
          href={searchOn(SEARCHABLE.test(latest) ? latest : "lol/latest", search.query.value)}
        >
          {t("onLatest")}
        </a>
      );
    }
    case "noneHere":
      return (
        <button type="button" class="btn" onClick={() => search.ask({ path: "" })}>
          {t("everywhere")}
        </button>
      );
    case "crowded":
    case "failed":
      return (
        <button type="button" class="btn" onClick={() => search.ask({})}>
          {t("again")}
        </button>
      );
    default:
      return null;
  }
}
