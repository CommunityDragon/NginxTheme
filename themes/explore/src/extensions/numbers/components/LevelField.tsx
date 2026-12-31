// The champion level that numbers are for: of one champion on its page, of all of them in the table.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { MAX_LEVEL } from "../state/address";
import type { NumbersState } from "../state/numbers";

/** LevelField's props */
export interface LevelFieldProps {
  t: Translate;
  state: NumbersState;
}

/** a slider, with the level in front of it */
export const LevelField: FunctionComponent<LevelFieldProps> = ({ t, state }) => {
  const { level } = state.build.value;
  const done = ((level - 1) / (MAX_LEVEL - 1)) * 100;
  return (
    <label class="level-field">
      <span class="num">{t("level", { level })}</span>
      <input
        type="range"
        class="position-slider"
        min={1}
        max={MAX_LEVEL}
        value={level}
        style={{ "--done": `${done}%` }}
        onInput={(e) => state.setBuild({ level: Number(e.currentTarget.value) })}
      />
    </label>
  );
};

if (import.meta.env.MODE === "development") {
  LevelField.displayName = "LevelField";
}
