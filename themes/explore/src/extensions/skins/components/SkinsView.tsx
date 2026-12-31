// The view's main column: a list with its filters, or one of its things.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { picturesHere, shownPictures } from "../../../lib/picture-zips";
import { skinsLocale } from "../../../lib/skins";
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

/** everything in #center; what is under the names of the lists slides from page to page */
export const SkinsView: FunctionComponent<SkinsViewProps> = ({ t, state }) => {
  const { kinds } = state;
  const { kind, key } = state.picks.value;
  const zips = zipsOf(t);
  const isLine = kind === "lines" && key !== "";
  const shown = isLine
    ? shownPictures(
        zips,
        "skins",
        skinsOfLine(state, key).map(({ thing }) => thing),
      )
    : picturesHere(zips, state);

  return (
    <>
      <KindBar
        kinds={kinds.map((id) => ({ id, title: t(id) }))}
        shown={kind}
        onShow={(id) => state.pick({ kind: kinds.find((one) => one === id) ?? kind, key: "" })}
      >
        <PictureMenu groups={zips} shown={shown} locale={skinsLocale()} />
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      <div key={`${kind}/${key}`} class="view-page">
        {key === "" ? <List t={t} state={state} /> : <Page t={t} state={state} />}
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinsView.displayName = "SkinsView";
}

function List({ t, state }: SkinsViewProps) {
  return (
    <>
      <FilterBar t={t} state={state} />
      {state.status.value === "failed" ? (
        <Notice t={t} state={state} />
      ) : (
        <Overview t={t} state={state} />
      )}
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
