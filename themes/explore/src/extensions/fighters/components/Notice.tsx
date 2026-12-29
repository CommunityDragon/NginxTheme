// What is under the header of a page while there is nothing to show.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import type { Translate } from "../../../lib/dict";
import { tabOf } from "../state/address";
import type { FightersState } from "../state/fighters";
import { PageHeader } from "./PageHeader";
import { PageLink } from "./PageLink";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: FightersState;
}

/** the form of each page, as components/ArtPage has it */
const SHAPES = { fighters: "", cards: "is-banner", stages: "is-video", finishers: "is-video" };

/** the shape of the page while its files are on their way, or why there is nothing and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const isFighter = kind === "fighters";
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
      const list = tabOf(kind);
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
      return key ? (
        <>
          <PageHeader t={t} state={state} />
          <div
            class={`art-page ${kind in SHAPES ? SHAPES[kind as "cards"] : "is-square"}`}
            aria-busy
          >
            <div class={isFighter ? "art-page__picture is-portrait" : "art-page__picture"} />
            {isFighter && <div class="numbers-card" />}
          </div>
        </>
      ) : null;
  }
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}
