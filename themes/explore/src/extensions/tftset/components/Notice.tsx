// What is in the place of the set while there is nothing to show.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import type { Translate } from "../../../lib/dict";
import { listOf } from "../state/address";
import type { SetState } from "../state/tftset";
import { PageLink } from "./PageLink";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: SetState;
}

/** empty cards while the files are on their way, or why there is nothing and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, state }) => {
  const list = listOf(state.picks.value.kind);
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
          <PageLink state={state} to={{ kind: list, key: "" }} class="btn">
            {t(`all_${list}`)}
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
