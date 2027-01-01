// What is in the place of a list or of one of its things while there is nothing to show.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import type { Translate } from "../../../lib/dict";
import { type Kind, listOf } from "../state/address";
import type { SetState, Status } from "../state/tftset";
import { PageLink } from "./PageLink";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: SetState;
  /** what is not there */
  kind: Kind;
  status: Status;
}

/** empty cards while the files are on their way, or why there is nothing and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, state, kind, status }) => {
  const list = listOf(kind);
  switch (status) {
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
