// What is in the place of the changes while there are none to show.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { addressOf, historyOf } from "../state/address";
import type { Changes } from "../state/changes";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  changes: Changes;
}

const CARDS = ["a", "b", "c"];

/** empty cards while they are on their way, or why there are none and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, changes }) => {
  const status = changes.status.value;
  if (status === "waiting") {
    return (
      <div class="changes-cards" role="status" aria-busy="true" aria-label={t("loading")}>
        {CARDS.map((card) => (
          <div key={card} class="changes-card changes-card--empty" />
        ))}
      </div>
    );
  }

  const missing = historyOf(changes.picks.value) ? "neverChanged" : "noPatch";
  const reason = status === "failed" ? "failed" : missing;
  return (
    <div class="empty changes-notice" role="status">
      <p>{t(reason)}</p>
      {status === "failed" ? (
        <button type="button" class="btn" onClick={changes.again}>
          {t("again")}
        </button>
      ) : (
        <a class="btn" href={`/${changes.game}/latest/${addressOf({})}`}>
          {t("onLatest")}
        </a>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}
