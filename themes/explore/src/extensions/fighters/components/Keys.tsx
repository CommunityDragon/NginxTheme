// The buttons of a move, drawn as keys: arrows for the directions, the makers' names for the buttons, and
// words for the rest.
import { Fragment, type FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { wordFor } from "../../../lib/words";
import { type Key, stepsOf } from "../state/buttons";

/** Keys' props */
export interface KeysProps {
  t: Translate;
  /** as the files write it: "air down+S1 > S1" */
  input: string;
  /** the same as players write it */
  notation: string | null;
}

/** how far the arrow to the right is turned; forward is to the right, as in the game's own list */
const TURNS: Record<string, number> = {
  forward: 0,
  "down-forward": 45,
  down: 90,
  "down-back": 135,
  back: 180,
  "up-back": 225,
  up: 270,
  "up-forward": 315,
};

/** steps that follow each other have a sign between them, and so have two buttons at the same time */
export const Keys: FunctionComponent<KeysProps> = ({ t, input, notation }) => {
  const steps = stepsOf(input);
  const spoken = steps.map((step) => step.map((key) => nameOf(t, key)).join(" + ")).join(", ");
  return (
    <span class="keys" role="img" aria-label={spoken} title={notation ?? undefined}>
      {steps.map((step, place) => (
        <span key={`${place} ${step.map(({ id }) => id)}`} class="keys__step">
          {step.map(({ look, id }, at) => (
            <Fragment key={id}>
              {look === "button" && step[at - 1]?.look === "button" && "+"}
              <kbd class={look === "button" ? undefined : `is-${look}`}>
                {look === "direction" ? <Arrow id={id} /> : nameOf(t, { look, id })}
              </kbd>
            </Fragment>
          ))}
        </span>
      ))}
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  Keys.displayName = "Keys";
}

const nameOf = (t: Translate, { look, id }: Key) => {
  switch (look) {
    case "button":
      return id;
    case "direction":
      return id
        .split("-")
        .map((direction) => t(`key_${direction}`))
        .join(" ");
    default:
      return wordFor(t, "key", id);
  }
};

const Arrow = ({ id }: { id: string }) => (
  <span class="keys__arrow" style={{ rotate: `${TURNS[id] ?? 0}deg` }}>
    <Icon name="forward" class="sm" />
  </span>
);
