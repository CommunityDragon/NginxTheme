// What is under the header of a page while there is nothing to show.
import type { FunctionComponent } from "preact";
import { ListNotice } from "../../../components/ListNotice";
import type { Translate } from "../../../lib/dict";
import type { CollectionState } from "../state/collection";
import { PageHeader } from "./PageHeader";
import { PAGE_SHAPES } from "./things";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: CollectionState;
}

/** the shape of the page while its list is on its way, or why there is nothing and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  return (
    <ListNotice
      state={state}
      failed={t("failed")}
      again={t("again")}
      missing={t("notHere")}
      list={{ kind, name: t(kind) }}
    >
      {key && (
        <>
          <PageHeader t={t} state={state} />
          <div class={`art-page ${PAGE_SHAPES[kind]}`} aria-busy>
            <div class="art-page__picture" />
          </div>
        </>
      )}
    </ListNotice>
  );
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}
