// A few choices beside each other of which one is on: the mouse button and the distance of a sum.
import type { FunctionComponent } from "preact";

/** ChoiceBar's props */
export interface ChoiceBarProps {
  /** what is chosen, read out */
  label: string;
  choices: { id: string; name: string }[];
  picked: string;
  onPick: (id: string) => void;
}

/** nothing when there is nothing to choose */
export const ChoiceBar: FunctionComponent<ChoiceBarProps> = ({ label, choices, picked, onPick }) =>
  choices.length > 1 ? (
    <fieldset class="tabs choice-bar" aria-label={label}>
      {choices.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          class={id === picked ? "on" : ""}
          aria-pressed={id === picked}
          onClick={() => onPick(id)}
        >
          {name}
        </button>
      ))}
    </fieldset>
  ) : null;

if (import.meta.env.MODE === "development") {
  ChoiceBar.displayName = "ChoiceBar";
}
