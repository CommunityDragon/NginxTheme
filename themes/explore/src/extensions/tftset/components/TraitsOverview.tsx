// All traits of the set: those a team is built around, and those of a single champion.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Trait } from "../state/files";
import { isFound } from "../state/lists";
import type { SetState } from "../state/tftset";
import { NothingFound } from "./NothingFound";
import { TileGroup } from "./TileGroup";
import { TraitCard } from "./TraitCard";

/** TraitsOverview's props */
export interface TraitsOverviewProps {
  t: Translate;
  state: SetState;
}

const byName = (a: Trait, b: Trait) => a.name.localeCompare(b.name, window.CD.lang);

/** the filter finds a champion's traits too */
export const TraitsOverview: FunctionComponent<TraitsOverviewProps> = ({ t, state }) => {
  const found = state.traits.value.filter((trait) => isFound(state, trait)).sort(byName);
  if (found.length === 0) {
    return <NothingFound t={t} state={state} />;
  }
  return (
    <>
      <Cards state={state} title={t("traits")} traits={found.filter((one) => !one.isUnique)} />
      <TileGroup
        t={t}
        state={state}
        title={t("unique")}
        kind="traits"
        things={found.filter((one) => one.isUnique)}
      />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  TraitsOverview.displayName = "TraitsOverview";
}

/** Cards' props */
interface CardsProps {
  state: SetState;
  title: string;
  traits: Trait[];
}

/** traits under a heading; nothing when there are none */
export function Cards({ state, title, traits }: CardsProps) {
  if (traits.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        {title}
        <span class="num">{traits.length}</span>
      </h3>
      <div class="trait-cards">
        {traits.map((trait) => (
          <TraitCard key={trait.key} state={state} trait={trait} />
        ))}
      </div>
    </section>
  );
}
