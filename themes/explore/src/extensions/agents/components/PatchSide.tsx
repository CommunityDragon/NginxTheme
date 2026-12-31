// The side column of the versions that changed numbers.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import { SideColumn } from "../../../components/SideColumn";
import type { Translate } from "../../../lib/dict";
import { changesIn } from "../../../lib/match-numbers";
import type { AgentsState } from "../state/agents";
import { patchAt, patchLabel } from "../state/patches";
import { findOf } from "./FilterBar";
import { nearestInPatches, patchesFound } from "./found-patches";

/** PatchSide's props */
export interface PatchSideProps {
  t: Translate;
  state: AgentsState;
}

/** a row for each version, with how many numbers it changed */
export const PatchSide: FunctionComponent<PatchSideProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const all = state.patches.value?.versions;
  const shown = key && all ? patchAt(all, key)?.version : undefined;
  return (
    <SideColumn
      shown={kind}
      picked={key}
      filter={state.text.value}
      onFilter={state.type}
      find={findOf(t, state)}
      nearest={nearestInPatches(state)}
      isListed={state.status.value !== "waiting"}
    >
      {patchesFound(state).map((patch) => (
        <PageLink
          key={patch.version}
          state={state}
          to={{ kind: "patches", key: patch.version }}
          class={patch.version === shown ? "side-list__item on" : "side-list__item"}
          isCurrent={patch.version === shown}
        >
          <span class="side-list__text num">{patchLabel(patch.version)}</span>
          <span class="side-count num">{changesIn(patch)}</span>
        </PageLink>
      ))}
    </SideColumn>
  );
};

if (import.meta.env.MODE === "development") {
  PatchSide.displayName = "PatchSide";
}
