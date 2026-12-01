// One object row of the tree: its name, type and path, and the box its fields go in.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { highlight } from "../../../lib/highlight";
import { isHash, shortName } from "../state/data";

/** ObjectRow's props */
export interface ObjectRowProps {
  /** the object's key: a path, or a hash in braces */
  name: string;
  /** its type, "" when it has none */
  type: string;
  /** its fields show: an empty body follows the row, filled in idle time */
  open: boolean;
  /** it is the selected object */
  selected: boolean;
  /** the filter's text, trimmed: its first match is marked */
  query: string;
}

/** one object of the tree, and the body its fields go in when it is open */
export const ObjectRow: FunctionComponent<ObjectRowProps> = ({
  name,
  type,
  open,
  selected,
  query,
}) => (
  <>
    <div
      class={`bin-object${open ? " is-open" : ""}${selected ? " is-selected" : ""}`}
      data-k={name}
    >
      <Icon name="right" class="sm bin-object__chevron" />
      <span class={isHash(name) ? "bin-object__name bin-object__name--hash" : "bin-object__name"}>
        {highlight(shortName(name), query)}
      </span>
      <span class="bin-object__type">{highlight(type, query)}</span>
      {!isHash(name) && name.includes("/") ? (
        <span class="bin-object__path" title={name}>
          <bdi>{name}</bdi>
        </span>
      ) : null}
    </div>
    {open ? <div class="bin-fields" data-b={name} /> : null}
  </>
);

if (import.meta.env.MODE === "development") {
  ObjectRow.displayName = "ObjectRow";
}
