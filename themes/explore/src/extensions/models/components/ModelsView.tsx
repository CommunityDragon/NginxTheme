// The view: a list, and one of its models on the stage in a sheet over it.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { KindBar } from "../../../components/KindBar";
import { ListNotice } from "../../../components/ListNotice";
import { ThingSheet } from "../../../components/ThingSheet";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { sheetOf } from "../../../lib/thing-steps";
import type { ModelsState } from "../state/models";
import { FilterBar } from "./FilterBar";
import { ModelPage } from "./ModelPage";
import { Overview } from "./Overview";

/** ModelsView's props */
export interface ModelsViewProps {
  t: Translate;
  state: ModelsState;
}

/** everything in the sheet; the lists slide from one to the next */
export const ModelsView: FunctionComponent<ModelsViewProps> = ({ t, state }) => {
  const list = state.listShown.value.id;
  const sheet = sheetOf(state);
  return (
    <>
      <KindBar
        kinds={state.game.lists.map(({ id }) => ({ id, title: t(id) }))}
        shown={list}
        onShow={(id) => state.pick({ kind: id, key: "" }, { filters: {} })}
      >
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      <div key={list} class="view-page">
        <List t={t} state={state} />
      </div>
      <ThingSheet
        {...sheet}
        // the forms of a unit are on one page
        page={sheet.page && (state.shown.value?.thing.id ?? sheet.page)}
        name={t(list)}
        tools={<VersionSelect label={t("version")} state={state} />}
      >
        <Page t={t} state={state} />
      </ThingSheet>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ModelsView.displayName = "ModelsView";
}

function List({ t, state }: ModelsViewProps) {
  if (state.isEmpty.value) {
    return (
      <CardsNotice>
        <p>{t("noModels")}</p>
        <a class="btn" href={`/${state.version.split("/")[0]}/?view=models`}>
          {t("newest")}
        </a>
      </CardsNotice>
    );
  }
  return (
    <>
      <FilterBar t={t} state={state} />
      {state.isListFailed.value ? <Notice t={t} state={state} /> : <Overview t={t} state={state} />}
    </>
  );
}

function Page({ t, state }: ModelsViewProps) {
  const status = state.status.value;
  return status === "failed" || status === "none" ? (
    <Notice t={t} state={state} />
  ) : (
    <ModelPage t={t} state={state} />
  );
}

/** why there is nothing, and what helps */
function Notice({ t, state }: ModelsViewProps) {
  const [first] = state.game.lists;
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
