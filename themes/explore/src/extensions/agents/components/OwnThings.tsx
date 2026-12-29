// What players can have of an agent or a theme besides: its cards, sprays, buddies and titles. There are only
// a few of each, so the kinds stand beside each other.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import type { ThingKind } from "../state/address";
import type { AgentsState } from "../state/agents";
import type { Listed } from "../state/files";
import { ownedBy } from "../state/lists";
import { layoutOf } from "./things";

/** OwnThings' props */
export interface OwnThingsProps {
  t: Translate;
  state: AgentsState;
  /** the id of the agent or the theme */
  owner: string;
  kinds: readonly ThingKind[];
}

/** only what the makers keep in the folders of the owner (state/owners.ts) */
export const OwnThings: FunctionComponent<OwnThingsProps> = ({ t, state, owner, kinds }) => (
  <div class="own-things">
    {kinds.map((kind) => (
      <OwnGroup
        key={kind}
        title={t(kind)}
        state={state}
        kind={kind}
        things={ownedBy(state, kind, owner)}
      />
    ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  OwnThings.displayName = "OwnThings";
}

/** OwnGroup's props */
interface OwnGroupProps {
  state: AgentsState;
  title: string;
  kind: ThingKind;
  things: Listed[];
}

/** as wide as its things */
function OwnGroup({ state, title, kind, things }: OwnGroupProps) {
  if (things.length === 0) {
    return null;
  }
  const { look, columnWidth, inside } = layoutOf(state, kind, { isOwnerKnown: true });
  return (
    <section
      class="numbers-group own-things__group"
      style={{ "--tile": `${columnWidth}px`, "--count": things.length }}
    >
      <h3>
        {title}
        <span class="num">{things.length}</span>
      </h3>
      <div class="own-things__tiles">
        {things.map((listed) => (
          <PageLink
            key={listed.thing.id}
            state={state}
            to={{ kind, key: listed.thing.id }}
            class={look}
          >
            {inside(listed)}
          </PageLink>
        ))}
      </div>
    </section>
  );
}
