// All augments of the set by tier.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { groupsIn, NO_TIER } from "../state/lists";
import { nameOf } from "../state/names";
import type { SetState } from "../state/tftset";
import { AugmentList } from "./AugmentList";
import { NothingFound } from "./NothingFound";

/** AugmentsOverview's props */
export interface AugmentsOverviewProps {
  t: Translate;
  state: SetState;
}

/** the text is looked for in theirs too */
export const AugmentsOverview: FunctionComponent<AugmentsOverviewProps> = ({ t, state }) => {
  const groups = groupsIn.augments(state);
  return (
    <>
      {groups.length === 0 && <NothingFound t={t} state={state} />}
      {groups.map(({ id, things }) => (
        <AugmentList
          key={id}
          state={state}
          title={id === NO_TIER ? t("kind_special") : nameOf(t, state, "style", id)}
          augments={things}
        />
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  AugmentsOverview.displayName = "AugmentsOverview";
}
