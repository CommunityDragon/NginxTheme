// What is in the place of the numbers while there are none to show.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import type { Translate } from "../../../lib/dict";
import { patchName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { PageLink } from "./PageLink";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: NumbersState;
}

/** empty cards while they are on their way, or why there are none and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, state }) => {
  const { kind } = state.picks.value;
  switch (state.status.value) {
    case "failed":
      return (
        <CardsNotice>
          <p>{t("failed")}</p>
          <button type="button" class="btn" onClick={state.again}>
            {t("again")}
          </button>
        </CardsNotice>
      );
    case "none":
      return (
        <CardsNotice>
          <p>{t("notHere")}</p>
          {state.foundIn.value && (
            <a class="btn" href={state.history.pageIn(state.foundIn.value)}>
              {patchName(state.foundIn.value, t)}
            </a>
          )}
          <PageLink state={state} to={{ kind }} class="btn">
            {t(`all_${kind}`)}
          </PageLink>
        </CardsNotice>
      );
    default:
      return <CardsNotice loading={t("loading")} />;
  }
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}
