// Those picked in a table, and the way to them side by side: it stays in view, however far down the table the last
// one was picked. Its styles are in styles/number-table.css.
import type { FunctionComponent } from "preact";
import type { TableThing } from "../lib/number-table";

/** NumberPicks' props */
export interface NumberPicksProps {
  picked: TableThing[];
  /** what the button says */
  sideBySide: string;
  onOpen: () => void;
}

/** its room under the table is there from the start */
export const NumberPicks: FunctionComponent<NumberPicksProps> = (props) => {
  const { picked, sideBySide, onOpen } = props;
  return (
    <div class="number-picks" role="status">
      {picked.length > 0 && (
        <p>
          <span lang={picked[0].lang}>{picked.map(({ name }) => name).join(" · ")}</span>
          <button type="button" class="btn primary" onClick={onOpen}>
            {sideBySide}
          </button>
        </p>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  NumberPicks.displayName = "NumberPicks";
}
