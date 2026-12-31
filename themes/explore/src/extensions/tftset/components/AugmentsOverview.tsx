// All augments of the set by tier.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import type { Translate } from "../../../lib/dict";
import type { Augment } from "../state/files";
import { byTier, isFound, NO_TIER } from "../state/lists";
import { nameOf } from "../state/names";
import type { SetState } from "../state/tftset";
import { AugmentList } from "./AugmentList";
import { NothingFound } from "./NothingFound";

/** AugmentsOverview's props */
export interface AugmentsOverviewProps {
  t: Translate;
  state: SetState;
}

/** the filter looks in their texts too */
export const AugmentsOverview: FunctionComponent<AugmentsOverviewProps> = ({ t, state }) => {
  const { only, augments, isOld } = state;

  const tiersOf = (some: Augment[]) => byTier(some, { isOld, words: state.words.value });
  const tiers = tiersOf(augments.value).filter(({ id }) => id !== NO_TIER);
  const groups = tiersOf(augments.value.filter((augment) => isFound(state, augment))).filter(
    ({ id }) => only.value === "" || id === only.value,
  );
  return (
    <>
      <FilterChips
        chips={tiers.map(({ id }) => ({ id, name: nameOf(t, state, "style", id) }))}
        picked={only.value}
        onPick={(id) => {
          only.value = id;
        }}
      />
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
