// A filter of a list: the browser's own list behind the filter's name or what is picked. Its
// styles are in styles/filter-select.css.
import type { FunctionComponent } from "preact";
import { Icon } from "./Icon";

/** FilterSelect's props */
export interface FilterSelectProps {
  /** the filter's name */
  label: string;
  /** what stands there while nothing is picked, when the name is beside it */
  none?: string;
  /** an empty list while the choices are on their way; what one is about stands in the open list only */
  choices: { id: string; name: string; about?: string }[];
  /** "" for all */
  picked: string;
  onPick: (id: string) => void;
  /** without a choice for all */
  isAlwaysPicked?: boolean;
}

/** a chip with an arrow, dark while something is picked */
export const FilterSelect: FunctionComponent<FilterSelectProps> = (props) => {
  const { label, none = label, choices, picked, onPick, isAlwaysPicked = false } = props;
  const name = choices.find(({ id }) => id === picked)?.name ?? "";
  const isPicked = picked !== "" && !isAlwaysPicked;
  return (
    <span class={isPicked ? "chip filter-select is-picked" : "chip filter-select"}>
      <span>{name || none}</span>
      <Icon name="down" class="sm" />
      <select
        aria-label={label}
        title={label}
        value={picked}
        onChange={(e) => onPick(e.currentTarget.value)}
      >
        {!isAlwaysPicked && <option value="">{none}</option>}
        {choices.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.about ? `${choice.name} · ${choice.about}` : choice.name}
          </option>
        ))}
      </select>
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  FilterSelect.displayName = "FilterSelect";
}
