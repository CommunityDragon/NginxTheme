// What is in the place of the numbers while there are none to show.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { NumbersState } from "../state/numbers";
import { PageLink } from "./PageLink";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: NumbersState;
}

const CARDS = ["a", "b", "c", "d"];

/** empty cards while they are on their way, or why there are none and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, state }) => {
  const status = state.status.value;
  if (status === "waiting" || status === "done") {
    return (
      <div class="numbers-cards" role="status" aria-busy="true" aria-label={t("loading")}>
        {CARDS.map((card) => (
          <div key={card} class="numbers-card numbers-card--empty" />
        ))}
      </div>
    );
  }

  const { kind } = state.picks.value;
  return (
    <div class="empty numbers-notice" role="status">
      <p>{t(status === "failed" ? "failed" : "notHere")}</p>
      {status === "failed" ? (
        <button type="button" class="btn" onClick={state.again}>
          {t("again")}
        </button>
      ) : (
        <PageLink state={state} to={{ kind }} class="btn">
          {t(`all_${kind}`)}
        </PageLink>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}
