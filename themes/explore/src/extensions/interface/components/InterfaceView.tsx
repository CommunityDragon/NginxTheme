// The view's main column: a list with its filters, a picture or a screen.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { KindBar } from "../../../components/KindBar";
import { VersionSelect } from "../../../components/VersionSelect";
import { KINDS } from "../state/address";
import type { Listed } from "../state/files";
import type { InterfaceState } from "../state/interface";
import { FilterBar } from "./FilterBar";
import { Notice } from "./Notice";
import { Overview } from "./Overview";
import { PicturePage } from "./PicturePage";
import { ScreenPage } from "./ScreenPage";

/** InterfaceView's props */
export interface InterfaceViewProps {
  state: InterfaceState;
}

/** everything in #center; what is under the names of the lists slides from page to page */
export const InterfaceView: FunctionComponent<InterfaceViewProps> = ({ state }) => {
  const { t } = state;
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
        <Page state={state} />
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  InterfaceView.displayName = "InterfaceView";
}

function Page({ state }: InterfaceViewProps) {
  const { t, game, folder } = state;
  const { kind, key } = state.picks.value;
  if (!folder || state.hasNone.value) {
    return (
      <CardsNotice>
        <p>{t(folder ? "noFiles" : `tooOld_${game}`)}</p>
        <a class="btn" href={`/${game}/latest/?view=interface`}>
          {t("newest")}
        </a>
      </CardsNotice>
    );
  }

  const status = state.status.value;
  if (key === "") {
    return (
      <>
        <FilterBar state={state} />
        {status === "failed" ? <Notice state={state} /> : <Overview state={state} />}
      </>
    );
  }
  if (status === "failed" || status === "none") {
    return <Notice state={state} />;
  }
  return kind === "screens" ? (
    <ScreenPage state={state} id={key.toLowerCase()} />
  ) : (
    <PicturePage state={state} listed={state.shown.value as Listed & { kind: "pictures" }} />
  );
}
