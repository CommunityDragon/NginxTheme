// What is under the header of a page while there is nothing to show.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import type { CardsState } from "../state/cards";
import { PageHeader } from "./PageHeader";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: CardsState;
}

/** the shape of the page while its files are on their way, or why there is nothing and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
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
    case "none": {
      const list = state.listed.value;
      return (
        <CardsNotice>
          <p>{t("notHere")}</p>
          <PageLink state={state} to={{ kind: list, key: "" }} class="btn">
            {t(`all_${list}`)}
          </PageLink>
        </CardsNotice>
      );
    }
    default:
      return (
        <>
          {key && <PageHeader t={t} state={state} />}
          {kind === "cards" || kind === "adventures" ? (
            <div class={kind === "cards" ? "art-page" : "art-page is-short"} aria-busy="true">
              <div class="art-page__picture" />
              <div class="numbers-card" />
            </div>
          ) : (
            <CardsNotice loading={t("loading")} />
          )}
        </>
      );
  }
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}
