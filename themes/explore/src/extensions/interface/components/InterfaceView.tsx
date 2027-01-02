// The view: a list with its filters, and a picture or a screen in a sheet over it.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { KindBar } from "../../../components/KindBar";
import { ThingSheet } from "../../../components/ThingSheet";
import { VersionSelect } from "../../../components/VersionSelect";
import { sheetOf } from "../../../lib/thing-steps";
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

/** everything in the sheet; the lists slide from one to the next */
export const InterfaceView: FunctionComponent<InterfaceViewProps> = ({ state }) => {
  const { t } = state;
  const list = state.list.value;
  return (
    <>
      <KindBar
        kinds={KINDS.map((id) => ({ id, title: t(id) }))}
        shown={list}
        onShow={(id) => state.pick({ kind: KINDS.find((one) => one === id) ?? list, key: "" })}
      >
        {!isWithout(state) && <FilterBar state={state} />}
      </KindBar>
      <div key={list} class="view-page">
        <List state={state} />
      </div>
      <ThingSheet
        {...sheetOf(state)}
        name={t(state.picks.value.kind)}
        tools={<VersionSelect label={t("version")} state={state} />}
      >
        <Page state={state} />
      </ThingSheet>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  InterfaceView.displayName = "InterfaceView";
}

/** the version has no files, or is older than any that has */
const isWithout = ({ folder, hasNone }: InterfaceState) => !folder || hasNone.value;

function List({ state }: InterfaceViewProps) {
  const { t, game, folder } = state;
  if (isWithout(state)) {
    return (
      <CardsNotice>
        <p>{t(folder ? "noFiles" : `tooOld_${game}`)}</p>
        <a class="btn" href={`/${game}/?view=interface`}>
          {t("newest")}
        </a>
      </CardsNotice>
    );
  }
  return state.isListFailed.value ? <Notice state={state} /> : <Overview state={state} />;
}

function Page({ state }: InterfaceViewProps) {
  const { kind, key } = state.picks.value;
  const status = state.status.value;
  if (status === "failed" || status === "none") {
    return <Notice state={state} />;
  }
  return kind === "screens" ? (
    <ScreenPage state={state} id={key.toLowerCase()} />
  ) : (
    <PicturePage state={state} listed={state.shown.value as Listed & { kind: "pictures" }} />
  );
}
