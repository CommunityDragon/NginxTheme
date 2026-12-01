// The result area: the list, or the one notice that fits (error, empty, loading).
import type { FunctionComponent } from "preact";
import type { PaletteState } from "../state/use-palette";
import { ResultsBody } from "./ResultsBody";

/** Results's props */
export interface ResultsProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
}

/** the scrolling result area */
export const Results: FunctionComponent<ResultsProps> = ({ palette }) => (
  <div ref={palette.list} class="search-results">
    <ResultsBody palette={palette} />
  </div>
);

if (import.meta.env.MODE === "development") {
  Results.displayName = "Results";
}
