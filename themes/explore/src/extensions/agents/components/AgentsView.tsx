// The view's main column: a list with its filters, or one of its things.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { agentsLocale } from "../../../lib/valorant";
import { TABS, type Tab, tabOf } from "../state/address";
import type { AgentsState } from "../state/agents";
import { zipsOf } from "../state/picture-zips";
import { AgentPage } from "./AgentPage";
import { CollectiblePage } from "./CollectiblePage";
import { FilterBar } from "./FilterBar";
import { Notice } from "./Notice";
import { Overview } from "./Overview";
import { SkinPage } from "./SkinPage";
import { ThemePage } from "./ThemePage";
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
  return (
    <>
      <KindBar
        kinds={TAB_NAMES.map((id) => ({ id, title: t(id) }))}
        shown={tab}
        onShow={(id) => state.pick({ kind: TAB_NAMES.find((one) => one === id) ?? tab, key: "" })}
      >
        <PictureMenu groups={zipsOf(t)} locale={agentsLocale()} />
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

function List({ t, state }: AgentsViewProps) {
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

function Page({ t, state }: AgentsViewProps) {
  const listed = state.shown.value;
  if (state.status.value !== "done" || !listed) {
    return <Notice t={t} state={state} />;
  }
  switch (listed.kind) {
    case "agents":
      return <AgentPage t={t} state={state} agent={listed.thing} />;
    case "skins":
      return <SkinPage t={t} state={state} skin={listed.thing} />;
    case "weapons":
      return <WeaponPage t={t} state={state} weapon={listed.thing} />;
    case "themes":
      return <ThemePage t={t} state={state} theme={listed.thing} />;
    default:
      return <CollectiblePage t={t} state={state} listed={listed} />;
  }
}
