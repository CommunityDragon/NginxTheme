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
  /** stands there alone on a phone, in the place of the text */
  icon?: string;
}

/** a chip with an arrow, dark while something is picked */
export const FilterSelect: FunctionComponent<FilterSelectProps> = (props) => {
  const { icon, label, none = label, choices, picked, onPick, isAlwaysPicked = false } = props;
  const name = choices.find(({ id }) => id === picked)?.name ?? "";
  const isPicked = picked !== "" && !isAlwaysPicked;
  const look = ["chip filter-select", isPicked && "is-picked", icon && "icon-chip"];

  return (
    <span class={look.filter(Boolean).join(" ")}>
      {icon && <Icon name={icon} class="sm icon-chip__icon" />}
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
