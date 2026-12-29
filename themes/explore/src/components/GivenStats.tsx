// The stats an item gives, in a line.
import type { FunctionComponent } from "preact";

/** GivenStats' props */
export interface GivenStatsProps {
  /** "+20%", "Attack speed" */
  stats: { id: string; name: string; amount: string }[];
}

/** nothing when it gives none */
export const GivenStats: FunctionComponent<GivenStatsProps> = ({ stats }) =>
  stats.length > 0 ? (
    <ul class="item-stats">
      {stats.map(({ id, name, amount }) => (
        <li key={id}>
          <b class="num">{amount}</b> {name}
        </li>
      ))}
    </ul>
  ) : null;

if (import.meta.env.MODE === "development") {
  GivenStats.displayName = "GivenStats";
}
