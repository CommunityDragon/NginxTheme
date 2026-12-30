// Links to a few things that a page belongs to, as rows with the name and a line about it: the act of a
// battle pass with its dates, the pass that a skin is from.
import type { ComponentChildren, FunctionComponent } from "preact";
import { NameRow } from "../../../components/NameRow";
import { PageLink } from "../../../components/PageLink";
import type { AgentsState } from "../state/agents";
import type { Listed } from "../state/files";
import { langOf } from "../state/library";
import { nameOf } from "../state/lists";

/** where a row leads, and what it says besides the name */
export interface LinkRow {
  listed: Listed;
  about: ComponentChildren;
}

/** LinkRows' props */
export interface LinkRowsProps {
  state: AgentsState;
  rows: LinkRow[];
}

/** nothing when there are none */
export const LinkRows: FunctionComponent<LinkRowsProps> = ({ state, rows }) =>
  rows.length > 0 ? (
    <div class="link-rows">
      {rows.map(({ listed, about }) => {
        const { kind, thing } = listed;
        const name = nameOf(listed);
        return (
          <PageLink
            key={thing.id}
            state={state}
            to={{ kind, key: thing.id }}
            class="name-row link-row"
          >
            <NameRow thing={{ name, lang: langOf(state, name), about }} />
          </PageLink>
        );
      })}
    </div>
  ) : null;

if (import.meta.env.MODE === "development") {
  LinkRows.displayName = "LinkRows";
}
