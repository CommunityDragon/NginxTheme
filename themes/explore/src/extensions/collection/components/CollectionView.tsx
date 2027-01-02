// The view: a list with its filters, and one of its things in a sheet over it.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { KindBar } from "../../../components/KindBar";
import { ThingSheet } from "../../../components/ThingSheet";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { sheetOf } from "../../../lib/thing-steps";
import { KINDS } from "../state/address";
import type { CollectionState } from "../state/collection";
import { FilterBar } from "./FilterBar";
import { Notice } from "./Notice";
import { Overview } from "./Overview";
import { ThingPage } from "./ThingPage";

/** CollectionView's props */
export interface CollectionViewProps {
  t: Translate;
  state: CollectionState;
}

/** everything in the sheet; the lists slide from one to the next */
export const CollectionView: FunctionComponent<CollectionViewProps> = ({ t, state }) => {
  const list = state.list.value;
  return (
    <>
      <KindBar
        kinds={KINDS.map((id) => ({ id, title: t(id) }))}
        shown={list}
        onShow={(id) => state.pick({ kind: KINDS.find((one) => one === id) ?? list, key: "" })}
      >
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      <div key={list} class="view-page">
        <List t={t} state={state} />
      </div>
      <ThingSheet
        {...sheetOf(state)}
        name={t(state.picks.value.kind)}
        tools={<VersionSelect label={t("version")} state={state} />}
      >
        <Page t={t} state={state} />
      </ThingSheet>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  CollectionView.displayName = "CollectionView";
}

function List({ t, state }: CollectionViewProps) {
  if (state.isTooOld) {
    return (
      <CardsNotice>
        <p>{t("tooOld")}</p>
        <a class="btn" href="/tft/?view=collection">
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

function Page({ t, state }: CollectionViewProps) {
  const listed = state.shown.value;
  const isDone = state.status.value === "done";
  return listed && (isDone || state.isOutlined.value) ? (
    <ThingPage
      t={t}
      state={state}
      listed={listed}
      whole={isDone ? state.whole(state.picks.value.kind, listed.thing.id) : undefined}
    />
  ) : (
    <Notice t={t} state={state} />
  );
}
