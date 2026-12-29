// What is under the header of a page while there is nothing to show.
import type { FunctionComponent } from "preact";
import { ListNotice } from "../../../components/ListNotice";
import type { Translate } from "../../../lib/dict";
import type { Kind } from "../state/address";
import type { SkinsState } from "../state/skins";
import { PageHeader } from "./PageHeader";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: SkinsState;
}

/** the shape of the page while its files are on their way, or why there is nothing and what helps */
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
          <Blank kind={kind} />
        </>
      )}
    </ListNotice>
  );
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}

/** the pictures' places, which are the same for all things of a kind */
function Blank({ kind }: { kind: Kind }) {
  switch (kind) {
    case "skins":
      return (
        <div class="art-page is-splash" aria-busy>
          <div class="art-page__picture" />
        </div>
      );
    case "lines":
      return <div aria-busy />;
    default:
      return (
        <div class={`art-page is-square is-small is-${kind}`} aria-busy>
          <div class="art-page__picture" />
        </div>
      );
  }
}
