// What numbers are of: the patch, the one to compare with and the game mode, over a list and on the page of a thing.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { TEST_SERVER } from "../../../lib/versions";
import { modeName, USUAL_MODE } from "../state/modes";
import { patchName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { Choice } from "./Choice";

/** ListChoices' and ThingChoices' props */
export interface ChoicesProps {
  t: Translate;
  state: NumbersState;
}

/** units are the same in every mode */
export const ListChoices: FunctionComponent<ChoicesProps> = ({ t, state }) => (
  <div class="numbers-choices">
    <PatchChoice t={t} state={state} />
    <ModeChoice t={t} state={state} modes={state.listModes.value} mode={state.listMode.value} />
  </div>
);

if (import.meta.env.MODE === "development") {
  ListChoices.displayName = "ListChoices";
}

/** a thing has links to its modes on its page: a choice that comes with the numbers would push it down on a phone */
export const ThingChoices: FunctionComponent<ChoicesProps> = ({ t, state }) => (
  <div class="numbers-choices">
    <PatchChoice t={t} state={state} />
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

/** as wide as "16.24", with nothing to see */
const NO_NUMBER = "\u2007\u2007\u2008\u2007\u2007";

/** the same page in another patch; as wide before the patches are known */
function PatchChoice({ t, state }: ChoicesProps) {
  const shown = state.shown.value || NO_NUMBER;
  const versions = state.versions.value;
  return (
    <Choice label={t("patch")} value={shown} onPick={state.toPatch}>
      {(versions.length > 0 ? versions : [shown, TEST_SERVER]).map((version) => (
        <option key={version} value={version}>
          {patchName(version, t)}
        </option>
      ))}
    </Choice>
  );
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
