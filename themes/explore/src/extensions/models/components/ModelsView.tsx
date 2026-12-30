// The view's main column: a list, or one of its models on the stage.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { KindBar } from "../../../components/KindBar";
import { ListFilters } from "../../../components/ListFilters";
import { ListNotice } from "../../../components/ListNotice";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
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
  return (
    <>
      <KindBar
        kinds={state.game.lists.map(({ id }) => ({ id, title: t(id) }))}
        shown={state.listShown.value.id}
        onShow={(id) => state.pick({ kind: id, key: "" }, { filters: {} })}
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
  const [first] = state.game.lists;
  if (state.isEmpty.value) {
    return (
      <CardsNotice>
        <p>{t("noModels")}</p>
        <a class="btn" href={`/${state.version.split("/")[0]}/latest/?view=models`}>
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
        list={{ kind: first.id, name: t(first.id) }}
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
