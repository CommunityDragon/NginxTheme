// The game modes that have numbers of their own for something.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Described } from "../state/files";
import { differentIn, modeName, USUAL_MODE } from "../state/modes";
import type { NumbersState } from "../state/numbers";

/** ModeLinks' props */
export interface ModeLinksProps {
  t: Translate;
  state: NumbersState;
  thing: Described;
}

/** a press shows the numbers of the mode, another one the usual ones */
export const ModeLinks: FunctionComponent<ModeLinksProps> = ({ t, state, thing }) => {
  const modes = differentIn(thing, state.words.value).filter((mode) =>
    state.modes.value.includes(mode),
  );
  if (modes.length === 0) {
    return null;
  }
  const now = state.mode.value;
  return (
    <span class="mode-links">
      {t("differentIn")}
      {modes.map((mode) => (
        <button
          key={mode}
          type="button"
          class="mode-links__mode"
          aria-pressed={mode === now}
          onClick={() => state.pickMode(mode === now ? USUAL_MODE : mode)}
        >
          {modeName(mode, t, state.words.value)}
        </button>
      ))}
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  ModeLinks.displayName = "ModeLinks";
}
