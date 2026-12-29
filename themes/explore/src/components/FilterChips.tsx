// Chips that narrow an overview down; a second press shows all again. Styles: styles/number-views.css.
import type { FunctionComponent } from "preact";

/** FilterChips' props */
export interface FilterChipsProps {
  chips: { id: string; name: string }[];
  /** "" for all */
  picked: string;
  onPick: (id: string) => void;
}

/** nothing when there is nothing to choose */
export const FilterChips: FunctionComponent<FilterChipsProps> = ({ chips, picked, onPick }) =>
  chips.length > 0 ? (
    <div class="numbers-chips">
      {chips.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          class="chip"
          aria-pressed={id === picked}
          onClick={() => onPick(id === picked ? "" : id)}
        >
          {name}
        </button>
      ))}
    </div>
  ) : null;

if (import.meta.env.MODE === "development") {
  FilterChips.displayName = "FilterChips";
}
