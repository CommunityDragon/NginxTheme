// Numbers as quiet rows, a name and its value: of an ability, a mouse button, or the rules of a match.
import type { FunctionComponent } from "preact";
import type { Stat } from "../../../lib/amounts";

/** FactRows' props */
export interface FactRowsProps {
  facts: Stat[];
}

/** nothing when there are none */
export const FactRows: FunctionComponent<FactRowsProps> = ({ facts }) =>
  facts.length > 0 ? (
    <dl class="fact-rows">
      {facts.map(({ id, name, lang, value }) => (
        <div key={id}>
          <dt lang={lang}>{name}</dt>
          <dd class="num">{value}</dd>
        </div>
      ))}
    </dl>
  ) : null;

if (import.meta.env.MODE === "development") {
  FactRows.displayName = "FactRows";
}
