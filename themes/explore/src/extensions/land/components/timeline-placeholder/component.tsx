// Earlier seasons or major versions before a first fetch: one row of bars each
import type { FunctionComponent } from "preact";
import { bars } from "../../state/placeholders";
import { PlaceholderBar } from "../placeholder-bar";

/** TimelinePlaceholder's props */
export interface Props {
  /** how many rows */
  rows: number;
}

/** a row of bars for each earlier season or major version */
export const TimelinePlaceholder: FunctionComponent<Props> = ({ rows }) => (
  <ol class="timeline">
    {bars(rows, (i) => (
      <li key={i}>
        <span class="timeline__bars">
          <PlaceholderBar />
          <PlaceholderBar />
          <PlaceholderBar />
        </span>
      </li>
    ))}
  </ol>
);

if (import.meta.env.MODE === "development") TimelinePlaceholder.displayName = "TimelinePlaceholder";
