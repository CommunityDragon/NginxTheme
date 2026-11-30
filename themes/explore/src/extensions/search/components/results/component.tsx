// The result area: the list, or the one notice that fits (error, empty, loading).
import type { FunctionComponent } from "preact";
import type { PaletteState } from "../../state/use-palette";
import { ResultsBody } from "../results-body";

/** Results's props */
export interface Props {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
}

/** the scrolling result area */
export const Results: FunctionComponent<Props> = ({ palette }) => (
  <div ref={palette.list} class="search-results">
    <ResultsBody palette={palette} />
  </div>
);

if (import.meta.env.MODE === "development") Results.displayName = "Results";
