// A choice in the row over the page: the browser's own list behind what is picked.
import type { ComponentChildren, FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";

/** Choice's props */
export interface ChoiceProps {
  label: string;
  value: string;
  onPick: (value: string) => void;
  /** there is nothing to choose here: it only says what counts */
  isFixed?: boolean;
  /** the options */
  children: ComponentChildren;
}

/** a chip with an arrow */
export const Choice: FunctionComponent<ChoiceProps> = (props) => {
  const { label, value, onPick, isFixed, children } = props;
  return (
    <span class="chip numbers-choice">
      <select
        disabled={isFixed}
        aria-label={label}
        title={label}
        value={value}
        onChange={(e) => onPick(e.currentTarget.value)}
      >
        {children}
      </select>
      <Icon name="down" class="sm" />
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  Choice.displayName = "Choice";
}
