// Stats as the game's own panels have them: a cell for each, its name over its value.
import type { FunctionComponent } from "preact";

/** one cell */
export interface Stat {
  id: string;
  name: string;
  /** of the name, when it is not in the page's language */
  lang?: string;
  value: string;
  /** smaller, beside the value */
  aside?: string;
}

/** StatGrid's props */
export interface StatGridProps {
  stats: Stat[];
}

/** four in a row, two on a phone */
export const StatGrid: FunctionComponent<StatGridProps> = ({ stats }) => (
  <dl class="stat-grid">
    {stats.map(({ id, name, lang, value, aside }) => (
      <div key={id} class="stat-grid__cell">
        <dt lang={lang}>{name}</dt>
        <dd class="num">
          {value}
          {aside && <small>{aside}</small>}
        </dd>
      </div>
    ))}
  </dl>
);

if (import.meta.env.MODE === "development") {
  StatGrid.displayName = "StatGrid";
}
