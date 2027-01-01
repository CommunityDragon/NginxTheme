// What is in the place of the changes while there are none to show.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { pageAt } from "../state/address";
import type { Changes } from "../state/changes";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  changes: Changes;
  /** in the sheet with what patches did to a thing */
  isHistory?: boolean;
}

const CARDS = ["a", "b", "c"];

/** empty cards while they are on their way, or why there are none and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, changes, isHistory }) => {
  const status = (isHistory ? changes.historyStatus : changes.status).value;
  if (status === "waiting") {
    return (
      <div class="changes-cards" role="status" aria-busy="true" aria-label={t("loading")}>
        {CARDS.map((card) => (
          <div key={card} class="changes-card changes-card--empty" />
        ))}
      </div>
    );
  }

  const missing = isHistory ? "neverChanged" : "noPatch";
  const reason = status === "failed" ? "failed" : missing;
  return (
    <div class="empty changes-notice" role="status">
      <p>{t(reason)}</p>
      {status === "failed" ? (
        <button
          type="button"
          class="btn"
          onClick={isHistory ? changes.againHistory : changes.again}
        >
          {t("again")}
        </button>
      ) : (
        <a class="btn" href={pageAt(changes.game, "latest")}>
          {t("onLatest")}
        </a>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}
