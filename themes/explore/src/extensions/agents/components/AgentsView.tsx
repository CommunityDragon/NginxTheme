// The view: a list with its filters, and one of its things in a sheet over it.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { KindBar } from "../../../components/KindBar";
import { ListForms } from "../../../components/ListForms";
import { PictureMenu } from "../../../components/PictureMenu";
import { ThingChanges } from "../../../components/ThingChanges";
import { ThingId } from "../../../components/ThingId";
import { ThingSheet } from "../../../components/ThingSheet";
import { VersionSelect } from "../../../components/VersionSelect";
import { placeOf } from "../../../lib/changes/files";
import type { Translate } from "../../../lib/dict";
import { picturesOfList, picturesOfThing } from "../../../lib/picture-zips";
import { sheetOf, stepsIn } from "../../../lib/thing-steps";
import { agentsLocale } from "../../../lib/valorant";
import { TABS, type Tab, tabOf } from "../state/address";
import type { AgentsState } from "../state/agents";
import type { Listed } from "../state/files";
import { isLight } from "../state/library";
import { patchAt } from "../state/patches";
import { zipsOf } from "../state/picture-zips";
import { AgentPage } from "./AgentPage";
import { BundlePage } from "./BundlePage";
import { CollectiblePage } from "./CollectiblePage";
import { EventPage } from "./EventPage";
import { FilterBar } from "./FilterBar";
import { patchesFound } from "./found-patches";
import { IdAnswer } from "./IdAnswer";
import { MissionsPage } from "./MissionsPage";
import { Notice } from "./Notice";
import { Overview } from "./Overview";
import { PassPage } from "./PassPage";
import { PatchList } from "./PatchList";
import { PatchPage } from "./PatchPage";
import { RulesPage } from "./RulesPage";
import { SeasonPage } from "./SeasonPage";
import { SeasonTimeline } from "./SeasonTimeline";
import { SkinPage } from "./SkinPage";
import { ThemePage } from "./ThemePage";
import { WeaponNumbers, weaponForm, weaponForms } from "./WeaponNumbers";
import { WeaponPage } from "./WeaponPage";

/** AgentsView's props */
export interface AgentsViewProps {
  t: Translate;
  state: AgentsState;
}

const TAB_NAMES = Object.keys(TABS) as Tab[];

/** everything in the sheet; the lists slide from one to the next */
export const AgentsView: FunctionComponent<AgentsViewProps> = ({ t, state }) => {
  const list = state.list.value;
  const tab = tabOf(list);
  const lists = state.listsOf(tab);
  const zips = zipsOf(t);
  const pictures = picturesOfThing(zips, state);

  return (
    <>
      <KindBar
        kinds={TAB_NAMES.map((id) => ({ id, title: t(id) }))}
        shown={tab}
        onShow={(id) => state.pick({ kind: TAB_NAMES.find((one) => one === id) ?? tab, key: "" })}
      >
        {lists.length > 1 && (
          <FilterSelect
            key={tab}
            label={t(tab)}
            choices={lists.map((id) => ({ id, name: t(id === "skins" ? "all_skins" : id) }))}
            picked={list}
            onPick={(id) => state.pick({ kind: lists.find((one) => one === id) ?? tab, key: "" })}
            isAlwaysPicked
          />
        )}
        {hasFilters(state) && <FilterBar t={t} state={state} />}
        {list === "numbers" && (
          <ListForms
            label={t("numbers")}
            choices={weaponForms(t, state)}
            picked={weaponForm(state)}
            onPick={(id) => state.openFilter("as", id ? [id] : [])}
          />
        )}
        <PictureMenu groups={zips} shown={picturesOfList(zips, state)} locale={agentsLocale()} />
      </KindBar>
      <div key={list} class="view-page">
        <Things t={t} state={state} />
      </div>
      <ThingSheet
        {...sheetOf(state)}
        {...(state.picks.value.kind === "patches" && { steps: patchSteps(state) })}
        name={t(state.picks.value.kind)}
        tools={
          <>
            {state.picks.value.kind !== "patches" && (
              <VersionSelect label={t("version")} state={state} />
            )}
            {pictures && <PictureMenu shown={pictures} locale={agentsLocale()} />}
          </>
        }
      >
        <Page t={t} state={state} />
      </ThingSheet>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  AgentsView.displayName = "AgentsView";
}

/** the versions are no things of a list */
function patchSteps(state: AgentsState) {
  const { key } = state.picks.value;
  const all = state.patches.value?.versions;
  const shown = key && all && patchAt(all, key);
  return stepsIn(
    patchesFound(state),
    (patch) => patch === shown,
    (patch, isBack) => state.pick({ kind: "patches", key: patch.version }, { isBack }),
  );
}

/** not where the text finds nothing; a comparison has those that were picked for it */
function hasFilters(state: AgentsState) {
  switch (state.list.value) {
    case "rules":
    case "missions":
      return false;
    case "numbers":
      return weaponForm(state) === "";
    default:
      return true;
  }
}

/** what the filters leave, or why there is nothing */
function Things({ t, state }: AgentsViewProps) {
  const byId = state.idResult.value;
  if (byId) {
    return <IdAnswer t={t} state={state} result={byId} />;
  }
  if (state.isListFailed.value || state.isMissing.value) {
    return <Notice t={t} state={state} />;
  }

  switch (state.list.value) {
    case "seasons":
      return <SeasonTimeline t={t} state={state} />;
    case "numbers":
      return <WeaponNumbers t={t} state={state} />;
    case "rules":
      return <RulesPage t={t} state={state} />;
    case "patches":
      return <PatchList t={t} state={state} />;
    case "missions":
      return <MissionsPage t={t} state={state} />;
    default:
      return <Overview t={t} state={state} />;
  }
}

function Page({ t, state }: AgentsViewProps) {
  const isFailed = state.status.value === "failed" || state.status.value === "none";
  if (state.picks.value.kind === "patches" && !isFailed) {
    return <PatchPage t={t} state={state} />;
  }
  const listed = state.shown.value;
  const isDone = state.status.value === "done";
  const isOutlined = listed && isLight(listed.kind) && state.isOutlined.value;
  if (!listed || !(isDone || isOutlined)) {
    return <Notice t={t} state={state} />;
  }
  return (
    <>
      <PageOf t={t} state={state} listed={listed} isDone={isDone} />
      {isDone && <LastParts key={listed.thing.id} t={t} state={state} listed={listed} />}
    </>
  );
}

/** what the game knows it by, and what patches did to it; a weapon's page has told that already, in numbers */
function LastParts({ t, state, listed: { kind, thing } }: AgentsViewProps & { listed: Listed }) {
  const place = placeOf(kind, { key: thing.id });
  // an agent's page has a list of the numbers that changed too
  const title = kind === "agents" ? t("historyOfTexts") : undefined;
  return (
    <>
      <ThingId id={state.whole(kind, thing.id)?.uuid} copy={t("copyId")} />
      {kind !== "weapons" && (
        <ThingChanges game="val" folder={state.version} place={place} title={title} />
      )}
    </>
  );
}

function PageOf({
  t,
  state,
  listed,
  isDone,
}: AgentsViewProps & { listed: Listed; isDone: boolean }) {
  switch (listed.kind) {
    case "agents":
      return <AgentPage t={t} state={state} agent={listed.thing} />;
    case "skins": {
      const whole = isDone ? state.whole("skins", listed.thing.id) : undefined;
      return <SkinPage t={t} state={state} skin={listed.thing} whole={whole} />;
    }
    case "weapons":
      return <WeaponPage t={t} state={state} weapon={listed.thing} />;
    case "themes":
      return <ThemePage t={t} state={state} theme={listed.thing} />;
    case "passes":
      return <PassPage t={t} state={state} pass={listed.thing} />;
    case "bundles":
      return <BundlePage t={t} state={state} bundle={listed.thing} />;
    case "seasons":
      return <SeasonPage t={t} state={state} season={listed.thing} />;
    case "events":
      return <EventPage t={t} state={state} event={listed.thing} />;
    default:
      return <CollectiblePage t={t} state={state} listed={listed} isOutlined={!isDone} />;
  }
}
