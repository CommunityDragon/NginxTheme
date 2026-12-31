// The view's main column: a list with its filters, or one of its things.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import { ThingChanges } from "../../../components/ThingChanges";
import { VersionSelect } from "../../../components/VersionSelect";
import { placeOf } from "../../../lib/changes/files";
import type { Translate } from "../../../lib/dict";
import { fightersLocale } from "../../../lib/two-xko";
import { COLLECTIBLES, TABS, tabOf } from "../state/address";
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

/** everything in #center; what is under the names of the lists slides from page to page */
export const FightersView: FunctionComponent<FightersViewProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const tab = tabOf(kind);
  return (
    <>
      <KindBar
        kinds={TABS.map((id) => ({ id, title: t(id) }))}
        shown={tab}
        onShow={(id) => state.pick({ kind: TABS.find((one) => one === id) ?? "fighters", key: "" })}
      >
        <PictureMenu groups={zipsOf(t)} locale={fightersLocale()} />
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      {tab === "collectibles" && (
        <FilterChips
          chips={COLLECTIBLES.map((id) => ({ id, name: t(id) }))}
          picked={kind}
          onPick={pickCollectible}
        />
      )}
      <div key={`${kind}/${key}`} class="view-page">
        {key === "" ? <List t={t} state={state} /> : <Page t={t} state={state} />}
      </div>
    </>
  );

  /** the picked one leads back to its list, and from there to all collectibles */
  function pickCollectible(id: string) {
    const picked = COLLECTIBLES.find((one) => one === (id || (key ? kind : "")));
    state.pick({ kind: picked ?? "collectibles", key: "" });
  }
};

if (import.meta.env.MODE === "development") {
  FightersView.displayName = "FightersView";
}

function List({ t, state }: FightersViewProps) {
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
