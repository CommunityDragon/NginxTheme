// What is in the place of the numbers while there are none to show.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { InnerLink } from "../../../components/InnerLink";
import type { Translate } from "../../../lib/dict";
import { addressOf } from "../state/address";
import { patchName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { PageLink } from "./PageLink";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  state: NumbersState;
  /** in the place of a list, and not of a thing */
  isOfList?: boolean;
}

/** empty cards while they are on their way, or why there are none and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ t, state, isOfList }) => {
  const status = isOfList ? state.listStatus : state.status;
  switch (status.value) {
    case "failed":
      return (
        <CardsNotice>
          <p>{t("failed")}</p>
          <button type="button" class="btn" onClick={isOfList ? state.listAgain : state.again}>
            {t("again")}
          </button>
        </CardsNotice>
      );
    case "none":
    // the patch has the list, and nothing in it
    case "done":
      return <NotHere t={t} state={state} />;
    default:
      return <CardsNotice loading={t("loading")} />;
  }
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}

/** that the patch does not have it, and one that does */
export function NotHere({ t, state }: NoticeProps) {
  const picks = state.picks.value;
  const { kind, page } = picks;
  return (
    <CardsNotice>
      <p>{t("notHere")}</p>
      {page === "" && state.history.versions.value.length > 0 && (
        <InnerLink
          class="btn"
          href={addressOf({ ...picks, page: "history" })}
          onPick={() => state.pickPage("history")}
        >
          {t("history")}
        </InnerLink>
      )}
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
}
