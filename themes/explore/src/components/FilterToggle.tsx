// A sign or a number in the row over a list that narrows it down; several can be on. Its styles are in
// styles/list-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";

/** FilterToggle's props */
export interface FilterToggleProps {
  id: string;
  /** read out, and shown under the pointer */
  title: string;
  /** all ids of this filter that are on */
  picked: string[];
  onPick: (ids: string[]) => void;
  children: ComponentChildren;
}

/** a press adds it to the picked ones or takes it away */
export const FilterToggle: FunctionComponent<FilterToggleProps> = (props) => {
  const { id, title, picked, onPick, children } = props;
  const isOn = picked.includes(id);
  const others = picked.filter((one) => one !== id);
  return (
    <button
      type="button"
      class="list-filters__toggle"
      aria-pressed={isOn}
      aria-label={title}
      title={title}
      onClick={() => onPick(isOn ? others : [...others, id])}
    >
      {children}
    </button>
  );
};

if (import.meta.env.MODE === "development") {
  FilterToggle.displayName = "FilterToggle";
}
