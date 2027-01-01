// The groups of champions that a trait can go to, when that is another one in each match.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { teamKey, teamUrl } from "../../../lib/tft-team";
import type { Trait } from "../state/files";
import { championsWith } from "../state/lists";
import type { SetState } from "../state/tftset";
import { Faces } from "./Faces";

/** LineUps' props */
export interface LineUpsProps {
  t: Translate;
  state: SetState;
  trait: Trait;
}

/** each group with a way into the planner, together with those that always have the trait; nothing for
 *  other traits */
export const LineUps: FunctionComponent<LineUpsProps> = ({ t, state, trait }) => {
  const groups = trait.lineUps ?? [];
  if (groups.length === 0) {
    return null;
  }

  const teamOf = (group: string[]) =>
    championsWith(state, [...trait.champions, ...group]).map(({ id }) =>
      teamKey(id, state.set.value),
    );
  return (
    <section class="numbers-group">
      <h3>
        {t("lineUps")}
        <span class="num">{groups.length}</span>
      </h3>
      <div class="line-ups">
        {groups.map((group) => (
          <div key={group.join()} class="numbers-card line-up">
            <Faces state={state} champions={championsWith(state, group)} />
            <a
              class="line-up__planner"
              href={teamUrl(state.version, teamOf(group), teamKey(trait.id, state.set.value))}
              title={t("planner")}
              aria-label={t("planner")}
            >
              <Icon name="right" />
            </a>
          </div>
        ))}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  LineUps.displayName = "LineUps";
}
