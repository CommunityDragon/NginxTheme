// A small field for a whole number.
import type { FunctionComponent } from "preact";

/** NumberField's props */
export interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

/** nobody has more health than this */
const MOST = 99999;

/** the label and the field; an empty field is 0 */
export const NumberField: FunctionComponent<NumberFieldProps> = ({ label, value, onChange }) => (
  <label class="number-field">
    <span>{label}</span>
    <input
      type="number"
      inputMode="numeric"
      min={0}
      max={MOST}
      step={1}
      value={value === 0 ? "" : value}
      placeholder="0"
      class="num"
      onInput={(e) => {
        const typed = Math.trunc(Number(e.currentTarget.value));
        onChange(Math.min(Math.max(typed || 0, 0), MOST));
      }}
    />
  </label>
);

if (import.meta.env.MODE === "development") {
  NumberField.displayName = "NumberField";
}
