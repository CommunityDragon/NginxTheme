// A filter of a list: the browser's own list behind the filter's name or what is picked. Its
// styles are in styles/filter-select.css.
import type { FunctionComponent } from "preact";
import { Icon } from "./Icon";

/** what one is about and the title over those of one group stand in the open list only */
interface Choice {
  id: string;
  name: string;
  about?: string;
  group?: string;
}

/** FilterSelect's props */
export interface FilterSelectProps {
  /** the filter's name */
  label: string;
  /** what stands there while nothing is picked, when the name is beside it */
  none?: string;
  /** an empty list while the choices are on their way */
  choices: Choice[];
  /** "" for all */
  picked: string;
  onPick: (id: string) => void;
  /** without a choice for all */
  isAlwaysPicked?: boolean;
  /** there is nothing to choose here: it only says what counts */
  isFixed?: boolean;
  /** stands there alone on a phone, in the place of the text */
  icon?: string;
}

/** a chip with an arrow, dark while something is picked */
export const FilterSelect: FunctionComponent<FilterSelectProps> = (props) => {
  const { icon, label, none = label, choices, picked, onPick, isFixed } = props;
  const { isAlwaysPicked = false } = props;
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
        disabled={isFixed}
        value={picked}
        onChange={(e) => onPick(e.currentTarget.value)}
      >
        {!isAlwaysPicked && <option value="">{none}</option>}
        {groupsOf(choices).map(([group, own]) =>
          group ? (
            <optgroup key={group} label={group}>
              {own.map(optionOf)}
            </optgroup>
          ) : (
            own.map(optionOf)
          ),
        )}
      </select>
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  FilterSelect.displayName = "FilterSelect";
}

const optionOf = ({ id, name, about }: Choice) => (
  <option key={id} value={id}>
    {about ? `${name} · ${about}` : name}
  </option>
);

function groupsOf(choices: Choice[]) {
  const groups = new Map<string, Choice[]>();
  for (const choice of choices) {
    const { group = "" } = choice;
    groups.set(group, [...(groups.get(group) ?? []), choice]);
  }
  return [...groups];
}
