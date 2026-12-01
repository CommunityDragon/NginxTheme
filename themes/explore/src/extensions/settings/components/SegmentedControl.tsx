// A row of radio buttons drawn as one control (the shared .segmented-control): theme, density.

/** SegmentedControl's props */
export interface SegmentedControlProps<T extends string = string> {
  /** the picked option's value */
  value: T;
  /** each option, as [value, label] */
  options: [T, string][];
  /** the group's accessible name */
  label: string;
  /** called with an option's value when it is picked */
  onPick: (value: T) => void;
}

/** a radio group drawn as one control. A function, not a FunctionComponent const: the value type
 *  carries through to onPick */
export function SegmentedControl<T extends string>({
  value,
  options,
  label,
  onPick,
}: SegmentedControlProps<T>) {
  return (
    <div class="segmented-control" role="radiogroup" aria-label={label}>
      {options.map(([optionValue, optionLabel]) => (
        <button
          type="button"
          role="radio"
          aria-checked={value === optionValue}
          class={value === optionValue ? "on" : ""}
          onClick={() => onPick(optionValue)}
        >
          {optionLabel}
        </button>
      ))}
    </div>
  );
}

if (import.meta.env.MODE === "development") {
  SegmentedControl.displayName = "SegmentedControl";
}
