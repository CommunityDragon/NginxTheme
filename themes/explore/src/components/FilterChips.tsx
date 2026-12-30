// Chips that narrow an overview down; a second press shows all again. Styles: styles/number-views.css.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { isInRow, toMiddle } from "../lib/scroll-row";

/** FilterChips' props */
export interface FilterChipsProps {
  /** an icon is the address of a picture, drawn in the colour of the text */
  chips: { id: string; name: string; icon?: string }[];
  /** "" for all */
  picked: string;
  onPick: (id: string) => void;
}

/** nothing when there is nothing to choose */
export const FilterChips: FunctionComponent<FilterChipsProps> = ({ chips, picked, onPick }) => {
  const row = useRef<HTMLDivElement>(null);
  // the page can start with one that is out of sight on a phone
  useLayoutEffect(() => {
    const chip = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row.current && chip && !isInRow(row.current, chip)) {
      toMiddle(row.current, chip);
    }
  }, [picked]);

  return chips.length > 0 ? (
    <div class="numbers-chips" ref={row}>
      {chips.map(({ id, name, icon }) => (
        <button
          key={id}
          type="button"
          class="chip"
          aria-pressed={id === picked}
          onClick={() => onPick(id === picked ? "" : id)}
        >
          {icon && <i class="chip__sign" style={{ "--sign": `url("${icon}")` }} />}
          {name}
        </button>
      ))}
    </div>
  ) : null;
};

if (import.meta.env.MODE === "development") {
  FilterChips.displayName = "FilterChips";
}
