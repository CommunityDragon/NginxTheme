// The view's main column: a list with its filters, or one of its things.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { KindBar } from "../../../components/KindBar";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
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

/** everything in #center; what is under the names of the lists slides from page to page */
export const CollectionView: FunctionComponent<CollectionViewProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  return (
    <>
      <KindBar
        kinds={KINDS.map((id) => ({ id, title: t(id) }))}
        shown={kind}
        onShow={(id) => state.pick({ kind: KINDS.find((one) => one === id) ?? kind, key: "" })}
      >
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      <div key={`${kind}/${key}`} class="view-page">
        <Page t={t} state={state} />
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  CollectionView.displayName = "CollectionView";
}

function Page({ t, state }: CollectionViewProps) {
  if (state.isTooOld) {
    return (
      <CardsNotice>
        <p>{t("tooOld")}</p>
        <a class="btn" href="/tft/latest/?view=collection">
          {t("newest")}
        </a>
      </CardsNotice>
    );
  }

  const status = state.status.value;
  const { kind, key } = state.picks.value;
  if (key !== "") {
    const listed = state.shown.value;
    const isDone = status === "done";
    return listed && (isDone || state.isOutlined.value) ? (
      <ThingPage
        t={t}
        state={state}
        listed={listed}
        whole={isDone ? state.whole(kind, listed.thing.id) : undefined}
      />
    ) : (
      <Notice t={t} state={state} />
    );
  }
  return (
    <>
      <FilterBar t={t} state={state} />
      {status === "failed" ? <Notice t={t} state={state} /> : <Overview t={t} state={state} />}
    </>
  );
}
