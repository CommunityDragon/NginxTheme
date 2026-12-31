// The view's main column: a list with its filters, or one of its things.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import { ThingChanges } from "../../../components/ThingChanges";
import { ThingId } from "../../../components/ThingId";
import { VersionSelect } from "../../../components/VersionSelect";
import { placeOf } from "../../../lib/changes/files";
import type { Translate } from "../../../lib/dict";
import { picturesHere } from "../../../lib/picture-zips";
import { agentsLocale } from "../../../lib/valorant";
import { type Kind, TABS, type Tab, tabOf } from "../state/address";
import type { AgentsState } from "../state/agents";
import type { Listed } from "../state/files";
import { isLight } from "../state/library";
import { zipsOf } from "../state/picture-zips";
import { AgentPage } from "./AgentPage";
import { BundlePage } from "./BundlePage";
import { CollectiblePage } from "./CollectiblePage";
import { EventPage } from "./EventPage";
import { FilterBar } from "./FilterBar";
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
import { WeaponNumbers } from "./WeaponNumbers";
import { WeaponPage } from "./WeaponPage";

/** AgentsView's props */
export interface AgentsViewProps {
  t: Translate;
  state: AgentsState;
}

const TAB_NAMES = Object.keys(TABS) as Tab[];

/** everything in #center; what is under the names of the lists slides from page to page */
export const AgentsView: FunctionComponent<AgentsViewProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const tab = tabOf(kind);
  const lists = state.listsOf(tab);
  const zips = zipsOf(t);
  return (
    <>
      <KindBar
        kinds={TAB_NAMES.map((id) => ({ id, title: t(id) }))}
        shown={tab}
        onShow={(id) => state.pick({ kind: TAB_NAMES.find((one) => one === id) ?? tab, key: "" })}
      >
        <PictureMenu groups={zips} shown={picturesHere(zips, state)} locale={agentsLocale()} />
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      <FilterChips
        key={tab}
        chips={lists.map((id) => ({ id, name: t(id === "skins" ? "all_skins" : id) }))}
        picked={kind}
        onPick={pickList}
      />
      <div key={`${kind}/${key}`} class="view-page">
        {key === "" ? <List t={t} state={state} /> : <Page t={t} state={state} />}
      </div>
    </>
  );

  /** the picked one leads back to its list, and from there to what the name on top has */
  function pickList(id: string) {
    const picked = lists.find((one) => one === (id || (key ? kind : "")));
    state.pick({ kind: picked ?? tab, key: "" });
  }
};

if (import.meta.env.MODE === "development") {
  AgentsView.displayName = "AgentsView";
}

/** those where the text finds nothing, or that have it in another place */
const WITHOUT_BAR: Kind[] = ["rules", "numbers", "missions"];

function List({ t, state }: AgentsViewProps) {
  return (
    <>
      {!WITHOUT_BAR.includes(state.picks.value.kind) && <FilterBar t={t} state={state} />}
      <Things t={t} state={state} />
    </>
  );
}

/** what the filters leave, or why there is nothing */
function Things({ t, state }: AgentsViewProps) {
  const { kind } = state.picks.value;
  const byId = state.idResult.value;
  if (byId) {
    return <IdAnswer t={t} state={state} result={byId} />;
  }
  const isNowhere = state.status.value === "failed" || state.status.value === "none";
  if (isNowhere || state.isMissing.value) {
    return <Notice t={t} state={state} />;
  }

  switch (kind) {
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
