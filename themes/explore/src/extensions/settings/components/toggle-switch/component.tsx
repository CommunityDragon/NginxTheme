import type { FunctionComponent } from "preact";

export interface Props {
  /** on or off */
  checked: boolean;
  /** its accessible name */
  label: string;
  /** called on a press */
  onToggle: () => void;
}

export const ToggleSwitch: FunctionComponent<Props> = ({ checked, label, onToggle }) => (
  <button
    type="button"
    class="toggle-switch"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onToggle}
  />
);
if (import.meta.env.MODE === "development") ToggleSwitch.displayName = "ToggleSwitch";
