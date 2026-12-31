// How many stars the numbers of champions are for.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { SetState } from "../state/tftset";

/** StarSwitch's props */
export interface StarSwitchProps {
  t: Translate;
  state: SetState;
  /** three, or four where there is a fourth one */
  most: number;
}

/** they stay from one champion to the next, and in the table of all */
export const StarSwitch: FunctionComponent<StarSwitchProps> = ({ t, state, most }) => {
  const picked = Math.min(state.stars.value, most);
  return (
    <div class="tabs star-switch" role="group" aria-label={t("stars")}>
      {Array.from({ length: most }, (_, index) => index + 1).map((stars) => (
        <button
          key={stars}
          type="button"
          class={stars === picked ? "on" : ""}
          aria-pressed={stars === picked}
          aria-label={t("starsN", { n: stars })}
          onClick={() => state.pickStars(stars)}
        >
          {"★".repeat(stars)}
        </button>
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  StarSwitch.displayName = "StarSwitch";
}
