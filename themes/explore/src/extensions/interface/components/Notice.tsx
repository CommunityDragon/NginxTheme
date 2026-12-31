// What is in the place of a list or a page when it could not be loaded, or the patch does not have it.
import type { FunctionComponent } from "preact";
import { ListNotice } from "../../../components/ListNotice";
import type { InterfaceState } from "../state/interface";

/** Notice's props */
export interface NoticeProps {
  state: InterfaceState;
}

/** why there is nothing, and what helps */
export const Notice: FunctionComponent<NoticeProps> = ({ state }) => {
  const { t } = state;
  const { kind } = state.picks.value;
  return (
    <ListNotice
      state={state}
      failed={t("failed")}
      again={t("again")}
      missing={t("notHere")}
      list={{ kind, name: t(kind) }}
    />
  );
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}
