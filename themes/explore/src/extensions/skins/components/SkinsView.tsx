// The view: a list with its filters, and one of its things in a sheet over it.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import { ThingSheet } from "../../../components/ThingSheet";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { picturesOfList, picturesOfThing, shownPictures } from "../../../lib/picture-zips";
import { skinsLocale } from "../../../lib/skins";
import { sheetOf } from "../../../lib/thing-steps";
import { skinsOfLine } from "../state/lists";
import { zipsOf } from "../state/picture-zips";
import type { SkinsState } from "../state/skins";
import { CollectiblePage } from "./CollectiblePage";
import { FilterBar } from "./FilterBar";
import { LinePage } from "./LinePage";
import { Notice } from "./Notice";
import { Overview } from "./Overview";
import { SkinPage } from "./SkinPage";

/** SkinsView's props */
export interface SkinsViewProps {
  t: Translate;
  state: SkinsState;
}

/** everything in the sheet; the lists slide from one to the next */
export const SkinsView: FunctionComponent<SkinsViewProps> = ({ t, state }) => {
  const { kinds } = state;
  const list = state.list.value;
  const zips = zipsOf(t);

  return (
    <>
      <KindBar
        kinds={kinds.map((id) => ({ id, title: t(id) }))}
        shown={list}
        onShow={(id) => state.pick({ kind: kinds.find((one) => one === id) ?? list, key: "" })}
      >
        <PictureMenu groups={zips} shown={picturesOfList(zips, state)} locale={skinsLocale()} />
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      <div key={list} class="view-page">
        <List t={t} state={state} />
      </div>
      <ThingSheet
        {...sheetOf(state)}
        name={t(state.picks.value.kind)}
        tools={
          <>
            <VersionSelect label={t("version")} state={state} />
            <Pictures t={t} state={state} />
          </>
        }
      >
        <Page t={t} state={state} />
      </ThingSheet>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinsView.displayName = "SkinsView";
}

/** those of the thing in the sheet; a line has those of its skins */
function Pictures({ t, state }: SkinsViewProps) {
  const { kind, key } = state.picks.value;
  const zips = zipsOf(t);
  const ofLine = () =>
    shownPictures(
      zips,
      "skins",
      skinsOfLine(state, key).map(({ thing }) => thing),
    );
  const shown = kind === "lines" ? ofLine() : picturesOfThing(zips, state);
  return shown ? <PictureMenu shown={shown} locale={skinsLocale()} /> : null;
}

function List({ t, state }: SkinsViewProps) {
  return (
    <>
      <FilterBar t={t} state={state} />
      {state.isListFailed.value ? <Notice t={t} state={state} /> : <Overview t={t} state={state} />}
    </>
  );
}

function Page({ t, state }: SkinsViewProps) {
  const listed = state.shown.value;
  const isDone = state.status.value === "done";
  if (listed?.kind === "skins" && (isDone || state.isOutlined.value)) {
    const whole = isDone ? state.whole("skins", listed.thing.id) : undefined;
    return <SkinPage t={t} state={state} skin={listed.thing} whole={whole} />;
  }
  if (!isDone || !listed) {
    return <Notice t={t} state={state} />;
  }
  switch (listed.kind) {
    case "lines":
      return <LinePage t={t} state={state} line={listed.thing} />;
    default:
      return <CollectiblePage t={t} state={state} listed={listed} />;
  }
}
