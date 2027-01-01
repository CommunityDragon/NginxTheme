// What is under the header of a page while there is nothing to show.
import type { FunctionComponent } from "preact";
import { ListNotice } from "../../../components/ListNotice";
import type { Translate } from "../../../lib/dict";
import { type Kind, tabOf } from "../state/address";
import type { AgentsState } from "../state/agents";
import { PageHeader } from "./PageHeader";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: AgentsState;
}

/** the shape of the page while its files are on their way, or why there is nothing and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const list = tabOf(kind);
  return (
    <ListNotice
      state={state}
      isMissing={key === "" && state.isMissing.value}
      failed={t("failed")}
      again={t("again")}
      missing={t("notHere")}
      list={{ kind: list, name: t(`all_${list}`) }}
    >
      {key && (
        <>
          <PageHeader t={t} state={state} />
          {state.hasPictures && <Blank kind={kind} />}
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
    case "agents":
      return (
        <div class="art-page is-square" aria-busy>
          <div class="art-page__picture is-figure" />
          <div class="numbers-card" />
        </div>
      );
    case "skins":
      return (
        <div class="numbers-card skin-stage" aria-busy>
          <div class="skin-stage__picture" />
        </div>
      );
    case "weapons":
      return (
        <div class="art-page" aria-busy>
          <div class="art-page__picture is-whole is-weapon" />
          <div class="numbers-card" />
        </div>
      );
    default:
      return <div aria-busy />;
  }
}
