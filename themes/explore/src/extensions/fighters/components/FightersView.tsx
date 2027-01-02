// The view: a list with its filters, and one of its things in a sheet over it.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import { ThingChanges } from "../../../components/ThingChanges";
import { ThingSheet } from "../../../components/ThingSheet";
import { VersionSelect } from "../../../components/VersionSelect";
import { placeOf } from "../../../lib/changes/files";
import type { Translate } from "../../../lib/dict";
import { sheetOf } from "../../../lib/thing-steps";
import { fightersLocale } from "../../../lib/two-xko";
import { COLLECTIBLES, type Kind, TABS, tabOf } from "../state/address";
import type { FightersState } from "../state/fighters";
import type { Listed } from "../state/files";
import { zipsOf } from "../state/picture-zips";
import { CollectiblePage } from "./CollectiblePage";
import { FighterPage } from "./FighterPage";
import { FilterBar } from "./FilterBar";
import { Notice } from "./Notice";
import { Overview } from "./Overview";
import { SkinPage } from "./SkinPage";

/** FightersView's props */
export interface FightersViewProps {
  t: Translate;
  state: FightersState;
}

/** all of them, and each kind */
const COLLECTED: Kind[] = ["collectibles", ...COLLECTIBLES];

/** everything in the sheet; the lists slide from one to the next */
export const FightersView: FunctionComponent<FightersViewProps> = ({ t, state }) => {
  const list = state.list.value;
  const tab = tabOf(list);
  return (
    <>
      <KindBar
        kinds={TABS.map((id) => ({ id, title: t(id) }))}
        shown={tab}
        onShow={(id) => state.pick({ kind: TABS.find((one) => one === id) ?? "fighters", key: "" })}
      >
        {tab === "collectibles" && (
          <FilterSelect
            label={t(tab)}
            choices={COLLECTED.map((id) => ({ id, name: t(id) }))}
            picked={list}
            onPick={(id) =>
              state.pick({ kind: COLLECTED.find((one) => one === id) ?? list, key: "" })
            }
            isAlwaysPicked
          />
        )}
        <FilterBar t={t} state={state} />
        <PictureMenu groups={zipsOf(t)} locale={fightersLocale()} />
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
  FightersView.displayName = "FightersView";
}

function List({ t, state }: FightersViewProps) {
  return state.isListFailed.value ? (
    <Notice t={t} state={state} />
  ) : (
    <Overview t={t} state={state} />
  );
}

function Page({ t, state }: FightersViewProps) {
  const listed = state.shown.value;
  if (state.status.value !== "done" || !listed) {
    return <Notice t={t} state={state} />;
  }
  const place = placeOf(listed.kind, { key: listed.thing.id });
  return (
    <>
      <PageOf t={t} state={state} listed={listed} />
      <ThingChanges game="2xko" folder={state.version} place={place} />
    </>
  );
}

function PageOf({ t, state, listed }: FightersViewProps & { listed: Listed }) {
  switch (listed.kind) {
    case "fighters":
      return <FighterPage t={t} state={state} fighter={listed.thing} />;
    case "skins":
      return <SkinPage t={t} state={state} skin={listed.thing} />;
    default:
      return <CollectiblePage t={t} state={state} listed={listed} />;
  }
}
