// The weapon, the theme or the agent that something belongs to, in the line under its name.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import type { ThingKind } from "../state/address";
import type { AgentsState } from "../state/agents";
import type { Listed, Thing } from "../state/files";
import { langOf } from "../state/library";

/** OwnerLink's props */
export interface OwnerLinkProps {
  state: AgentsState;
  /** a thing whose agent or theme it is */
  of?: Listed;
  /** or the owner itself */
  kind?: ThingKind;
  thing?: Thing;
  /** something stands before it */
  isNext?: boolean;
}

/** nothing for what is nobody's */
export const OwnerLink: FunctionComponent<OwnerLinkProps> = (props) => {
  const { state, of, isNext } = props;
  const { agentOf, themeOf } = state.owners.value;
  const agent = of && agentOf(of);
  const owner = props.thing ?? agent ?? (of && themeOf(of));
  if (!owner) {
    return null;
  }

  const kind = props.kind ?? (agent ? "agents" : "themes");
  return (
    <>
      {isNext && " · "}
      <PageLink
        state={state}
        to={{ kind, key: owner.id }}
        class="owner-link"
        lang={langOf(state, owner.name)}
      >
        {owner.name}
      </PageLink>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  OwnerLink.displayName = "OwnerLink";
}
