// What the numbers of a thing are of: the patch to compare with and the game mode, over its page.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import type { Translate } from "../../../lib/dict";
import { modeName, USUAL_MODE } from "../state/modes";
import type { NumbersState } from "../state/numbers";

/** ThingChoices' props */
export interface ChoicesProps {
  t: Translate;
  state: NumbersState;
}

/** an item has links to its modes on its page: a choice that comes with the numbers would push it down on a phone */
export const ThingChoices: FunctionComponent<ChoicesProps> = ({ t, state }) => (
  <div class="numbers-choices">
    <SinceChoice t={t} state={state} />
    {state.picks.value.kind === "champions" && (
      <ModeChoice
        t={t}
        state={state}
        modes={state.modes.value}
        mode={state.mode.value}
        isFixed={state.picks.value.page === "history"}
      />
    )}
  </div>
);

if (import.meta.env.MODE === "development") {
  ThingChoices.displayName = "ThingChoices";
}

/** the older patch to compare with */
function SinceChoice({ t, state }: ChoicesProps) {
  const { since } = state.picks.value;
  const before = state.before.value;
  // one of the address shows before the others are known
  const offered = since && !before.includes(since) ? [since, ...before] : before;
  return (
    <FilterSelect
      label={t("compare")}
      choices={offered.map((id) => ({ id, name: t("since", { patch: id }) }))}
      picked={since}
      onPick={state.pickSince}
    />
  );
}

/** ModeChoice's props */
interface ModeChoiceProps extends ChoicesProps {
  modes: string[];
  mode: string;
  isFixed?: boolean;
}

/** the modes that have numbers of their own, or things of their own; the history is of the usual one */
function ModeChoice({ t, state, modes, mode: picked, isFixed }: ModeChoiceProps) {
  if (modes.length < 2) {
    return null;
  }
  return (
    <FilterSelect
      label={t("mode")}
      choices={modes.map((id) => ({ id, name: modeName(id, t, state.words.value) }))}
      picked={isFixed ? USUAL_MODE : picked}
      onPick={state.pickMode}
      isAlwaysPicked
      isFixed={isFixed}
    />
  );
}
