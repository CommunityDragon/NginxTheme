// A whole number to type, with a minus and a plus beside it.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { type Limits, stepped, within } from "../state/roll";

/** Stepper's props */
export interface StepperProps {
  t: Translate;
  label: string;
  /** smaller, under the label: "of 30" */
  about?: string;
  value: number;
  limits: Limits;
  onChange: (value: number) => void;
}

/** a number outside the limits becomes the nearest one inside */
export const Stepper: FunctionComponent<StepperProps> = (props) => {
  const { t, label, about, value, limits, onChange } = props;
  /** what is being typed, which can be nothing for a moment */
  const [typed, setTyped] = useState<string>();

  function type(text: string) {
    const number = within(Number(text), limits);
    setTyped(Number(text) > limits.most ? String(number) : text);
    if (text !== "") {
      onChange(number);
    }
  }

  const step = (direction: 1 | -1) => {
    setTyped(undefined);
    onChange(stepped(value, direction, limits));
  };
  return (
    <div class="stepper">
      <label class="stepper__field">
        <span class="stepper__label">
          {label}
          {about !== undefined && <small class="num">{about}</small>}
        </span>
        <input
          type="number"
          inputMode="numeric"
          class="num"
          min={limits.least}
          max={limits.most}
          step={1}
          value={typed ?? value}
          disabled={limits.least === limits.most}
          onInput={(e) => type(e.currentTarget.value)}
          onBlur={() => setTyped(undefined)}
        />
      </label>
      <button
        type="button"
        class="stepper__less"
        aria-label={`${t("less")}: ${label}`}
        disabled={value <= limits.least}
        onClick={() => step(-1)}
      >
        <Icon name="minus" class="sm" />
      </button>
      <button
        type="button"
        class="stepper__more"
        aria-label={`${t("more")}: ${label}`}
        disabled={value >= limits.most}
        onClick={() => step(1)}
      >
        <Icon name="plus" class="sm" />
      </button>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Stepper.displayName = "Stepper";
}
