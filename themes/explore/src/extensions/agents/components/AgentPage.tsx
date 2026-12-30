// An agent: who they are, what they can do, and what players can have of them.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import type { Translate } from "../../../lib/dict";
import { clearPicture, pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { Agent } from "../state/files";
import { langOf } from "../state/library";
import { AbilityCard } from "./AbilityCard";
import { OwnThings } from "./OwnThings";
import { PageHeader } from "./PageHeader";
import { ThingHistory } from "./ThingHistory";

/** AgentPage's props */
export interface AgentPageProps {
  t: Translate;
  state: AgentsState;
  agent: Agent;
}

const OWN = ["skins", "cards", "sprays", "buddies", "titles", "passes"] as const;

/** the portrait is as high as the text beside it, or higher */
export const AgentPage: FunctionComponent<AgentPageProps> = ({ t, state, agent }) => {
  const { id, role, portraits, abilities } = agent;
  return (
    <>
      <PageHeader t={t} state={state}>
        <span lang={langOf(state, role.name)}>{role.name}</span>
      </PageHeader>
      {state.hasPictures ? (
        <ArtPage
          shape="is-square"
          look="is-figure"
          picture={clearPicture(state.version, portraits.full, 1024)}
          label={t("fullPicture")}
        >
          <About state={state} agent={agent} />
        </ArtPage>
      ) : (
        <section class="numbers-card">
          <About state={state} agent={agent} />
        </section>
      )}

      <section class="numbers-group">
        <h3>{t("abilities")}</h3>
        <div class="ability-cards">
          {abilities.map((ability) => (
            <AbilityCard key={ability.slot} t={t} state={state} ability={ability} />
          ))}
        </div>
      </section>
      <ThingHistory t={t} state={state} />
      <OwnThings t={t} state={state} owner={id} kinds={OWN} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  AgentPage.displayName = "AgentPage";
}

/** who they are, and what their role is for */
function About({ state, agent: { description, role } }: Omit<AgentPageProps, "t">) {
  const icon = pictureOf(state.version, role.icon, 80);
  return (
    <>
      <p class="about-text" lang={langOf(state, description)}>
        {description}
      </p>
      <div class="agent-role">
        {icon && (
          <span class="agent-role__sign">
            <img src={icon} alt="" width={36} height={36} />
          </span>
        )}
        <p class="about-text" lang={langOf(state, role.description)}>
          <b>{role.name}</b>
          {role.description}
        </p>
      </div>
    </>
  );
}
