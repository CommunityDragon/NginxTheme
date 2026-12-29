// The view's main column: a list, or one of its models on the stage.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { KindBar } from "../../../components/KindBar";
import { ListFilters } from "../../../components/ListFilters";
import { ListNotice } from "../../../components/ListNotice";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { LISTS } from "../state/address";
import type { ModelsState } from "../state/models";
import { ModelPage } from "./ModelPage";
import { Overview } from "./Overview";

/** ModelsView's props */
export interface ModelsViewProps {
  t: Translate;
  state: ModelsState;
}

/** everything in #center; what is under the names of the lists slides from page to page */
export const ModelsView: FunctionComponent<ModelsViewProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const list = state.listShown.value;
  return (
    <>
      <KindBar
        kinds={LISTS.map((id) => ({ id, title: t(id) }))}
        shown={list}
        onShow={(id) =>
          state.pick({ kind: LISTS.find((one) => one === id) ?? list, key: "" }, { filters: {} })
        }
      >
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      <div key={`${kind}/${state.shown.value?.thing.id ?? key}`} class="view-page">
        <Page t={t} state={state} />
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ModelsView.displayName = "ModelsView";
}

function Page({ t, state }: ModelsViewProps) {
  if (state.isEmpty.value) {
    return (
      <CardsNotice>
        <p>{t("noModels")}</p>
        <a class="btn" href="/tft/latest/?view=models">
          {t("newest")}
        </a>
      </CardsNotice>
    );
  }

  const status = state.status.value;
  const isPage = state.picks.value.key !== "";
  if (status === "failed" || status === "none") {
    return (
      <ListNotice
        state={state}
        failed={t("listFailed")}
        again={t("retry")}
        missing={t("notHere")}
        list={{ kind: "champions", name: t("champions") }}
      />
    );
  }
  return isPage ? (
    <ModelPage t={t} state={state} />
  ) : (
    <>
      <ListFilters state={state} find={t("find")} clear={t("clear")} />
      <Overview t={t} state={state} />
    </>
  );
}
