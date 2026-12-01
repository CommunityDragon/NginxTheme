// An on/off switch (role=switch); its row's <label> toggles it too.
import type { FunctionComponent } from "preact";

/** ToggleSwitch's props */
export interface ToggleSwitchProps {
  /** on or off */
  checked: boolean;
  /** its accessible name */
  label: string;
  /** called on a press */
  onToggle: () => void;
}

/** an on/off switch */
export const ToggleSwitch: FunctionComponent<ToggleSwitchProps> = ({
  checked,
  label,
  onToggle,
}) => (
  <button
    type="button"
    class="toggle-switch"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onToggle}
  />
);

if (import.meta.env.MODE === "development") {
  ToggleSwitch.displayName = "ToggleSwitch";
}
