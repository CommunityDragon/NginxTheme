// All augments of the set by tier.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import type { Translate } from "../../../lib/dict";
import { byTier, isFound, NO_TIER, TIERS } from "../state/lists";
import type { SetState } from "../state/tftset";
import { AugmentList } from "./AugmentList";

/** AugmentsOverview's props */
export interface AugmentsOverviewProps {
  t: Translate;
  state: SetState;
}

/** the filter looks in their texts too */
export const AugmentsOverview: FunctionComponent<AugmentsOverviewProps> = ({ t, state }) => {
  const { only, augments } = state;
  const found = augments.value.filter((augment) => isFound(state, augment));
  const groups = byTier(found, state.isOld).filter(
    ({ id }) => only.value === "" || id === only.value,
  );
  return (
    <>
      <FilterChips
        chips={TIERS.map((id) => ({ id, name: t(`style_${id}`) }))}
        picked={only.value}
        onPick={(id) => {
          only.value = id;
        }}
      />
      {groups.length === 0 && <p class="numbers-none">{t("noMatch")}</p>}
      {groups.map(({ id, things }) => (
        <AugmentList
          key={id}
          state={state}
          title={t(id === NO_TIER ? "kind_special" : `style_${id}`)}
          augments={things}
        />
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  AugmentsOverview.displayName = "AugmentsOverview";
}
