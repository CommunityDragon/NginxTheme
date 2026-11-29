// Earlier seasons or major versions before a first fetch: one row of bars each
import type { FunctionComponent } from "preact";
import { bars } from "../../state/util";
import { PlaceholderBar } from "../placeholder-bar";

export interface Props {
  /** how many rows */
  rows: number;
}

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
