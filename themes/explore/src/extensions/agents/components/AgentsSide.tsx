// The side column: what the filters leave of the list that shows, to go from one to the next.
import type { FunctionComponent } from "preact";
import { ListSide } from "../../../components/ListSide";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { ThingKind } from "../state/address";
import type { AgentsState } from "../state/agents";
import type { Listed } from "../state/files";
import { langOf } from "../state/library";
import { nameOf } from "../state/lists";
import { findOf } from "./FilterBar";
import { iconOf } from "./things";

/** the lists have these in that size already */
const SIDES: Partial<Record<ThingKind, 320>> = { skins: 320, weapons: 320 };

/** AgentsSide's props */
export interface AgentsSideProps {
  t: Translate;
  state: AgentsState;
}

/** titles have no picture, and older versions have none at all */
export const AgentsSide: FunctionComponent<AgentsSideProps> = ({ t, state }) => (
  <ListSide state={state} find={findOf(t, state)} sideOf={(listed) => rowOf(state, listed)} />
);

if (import.meta.env.MODE === "development") {
  AgentsSide.displayName = "AgentsSide";
}

function rowOf(state: AgentsState, listed: Listed) {
  const name = nameOf(listed);
  const { path, look } = iconOf(state, listed);
  const hasPicture = state.hasPictures && listed.kind !== "titles";
  return {
    name,
    lang: langOf(state, name),
    picture: hasPicture
      ? { source: pictureOf(state.version, path, SIDES[listed.kind] ?? 80), look }
      : undefined,
  };
}
