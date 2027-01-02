// What the numbers of a thing are of: the patch to compare with and the game mode, over its page.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { modeName, USUAL_MODE } from "../state/modes";
import type { NumbersState } from "../state/numbers";
import { Choice } from "./Choice";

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
    <Choice label={t("compare")} value={since} onPick={state.pickSince}>
      <option value="">{t("compare")}</option>
      {offered.map((version) => (
        <option key={version} value={version}>
          {t("since", { patch: version })}
        </option>
      ))}
    </Choice>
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
    <Choice
      label={t("mode")}
      value={isFixed ? USUAL_MODE : picked}
      onPick={state.pickMode}
      isFixed={isFixed}
    >
      {modes.map((mode) => (
        <option key={mode} value={mode}>
          {modeName(mode, t, state.words.value)}
        </option>
      ))}
    </Choice>
  );
}
