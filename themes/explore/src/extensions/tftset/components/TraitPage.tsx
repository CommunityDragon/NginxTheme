// A trait: what it does with how many champions, who has it, its emblem and its augments.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { teamKey, teamUrl } from "../../../lib/tft-team";
import type { Trait, TraitLevel } from "../state/files";
import { championsOf, stepsOf } from "../state/lists";
import { nameOf } from "../state/names";
import type { SetState } from "../state/tftset";
import { AugmentList } from "./AugmentList";
import { LineUps } from "./LineUps";
import { PageHeader } from "./PageHeader";
import { SetText } from "./SetText";
import { TileGroup } from "./TileGroup";

/** TraitPage's props */
export interface TraitPageProps {
  t: Translate;
  state: SetState;
  trait: Trait;
}

/** the planner opens with its champions on the board */
export const TraitPage: FunctionComponent<TraitPageProps> = ({ t, state, trait }) => {
  const champions = championsOf(state, trait);
  const team = champions.map(({ id }) => teamKey(id, state.set.value));
  // a champion's own trait has a single level, which the text is about already
  const levels = trait.levels.filter(({ markup }) => markup);
  return (
    <>
      <PageHeader t={t} state={state} subtitle={trait.isUnique ? t("unique") : stepsOf(trait)}>
        {team.length > 0 && (
          <a class="chip" href={teamUrl(state.version, team)}>
            {t("planner")}
          </a>
        )}
      </PageHeader>
      <section class="numbers-card">
        <SetText t={t} state={state} markup={trait.intro} />
        {levels.length > 0 && (
          <ol class="trait-levels">
            {levels.map((level, index) => (
              <Level key={`${index}`} t={t} state={state} level={level} />
            ))}
          </ol>
        )}
      </section>

      <TileGroup t={t} state={state} title={t("champions")} kind="champions" things={champions} />
      <LineUps t={t} state={state} trait={trait} />
      <TileGroup
        t={t}
        state={state}
        title={t("emblem")}
        kind="items"
        things={state.items.value.filter((item) => item.trait === trait.key)}
      />
      <AugmentList
        state={state}
        title={t("augments")}
        augments={state.augments.value.filter(({ traits }) => traits.includes(trait.key))}
      />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  TraitPage.displayName = "TraitPage";
}

/** how many champions, in the colour the game has for the level, and what it does */
function Level({ t, state, level }: Omit<TraitPageProps, "trait"> & { level: TraitLevel }) {
  const { units, counts, style, markup } = level;
  return (
    <li>
      <span class={`trait-levels__units num is-${style}`} title={nameOf(t, state, "style", style)}>
        {units}
        {counts === "stars" && "★"}
      </span>
      <SetText t={t} state={state} markup={markup} />
    </li>
  );
}
