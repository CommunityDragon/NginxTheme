// What is under the header of a page while there is nothing to show.
import type { FunctionComponent } from "preact";
import { ListNotice } from "../../../components/ListNotice";
import type { Translate } from "../../../lib/dict";
import { tabOf } from "../state/address";
import type { FightersState } from "../state/fighters";
import { PageHeader } from "./PageHeader";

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
  const list = tabOf(kind);
  return (
    <ListNotice
      state={state}
      failed={t("failed")}
      again={t("again")}
      missing={t("notHere")}
      list={{ kind: list, name: t(`all_${list}`) }}
    >
      {key && (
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
      )}
    </ListNotice>
  );
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}
