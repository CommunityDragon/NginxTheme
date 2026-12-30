// What is under the header of a page while there is nothing to show.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { isCollectible, type Kind, tabOf } from "../state/address";
import type { CardsState } from "../state/cards";
import { PAGE_SHAPES } from "./collectibles";
import { PageHeader } from "./PageHeader";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: CardsState;
}

/** the shape of the page while its files are on their way, or why there is nothing and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const shape = shapeOf(kind);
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
      const list = tabOf(state.listed.value);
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
          {shape === undefined ? (
            <CardsNotice loading={t("loading")} />
          ) : (
            <div class={`art-page ${shape}`} aria-busy="true">
              <div class="art-page__picture" />
              <div class="numbers-card" />
            </div>
          )}
        </>
      );
  }
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}

/** the form of a page with a picture on top, none for the others */
function shapeOf(kind: Kind) {
  if (isCollectible(kind)) {
    return PAGE_SHAPES[kind];
  }
  const shapes: Partial<Record<Kind, string>> = { cards: "", adventures: "is-short" };
  return shapes[kind];
}
