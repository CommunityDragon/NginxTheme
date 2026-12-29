// A link to another list or thing, which this page shows itself.
import type { FunctionComponent } from "preact";
import { InnerLink, type InnerLinkLook } from "../../../components/InnerLink";
import { addressOf, type Filters, type Picks } from "../state/address";
import type { FightersState } from "../state/fighters";
import { areAlike } from "../state/lists";

/** a page, and what it starts with */
export interface Target extends Picks {
  /** what is open on a fighter's page: "move:foxfire_blast" */
  part?: string;
  /** in place of those that are picked now */
  filters?: Filters;
}

/** PageLink's props */
export interface PageLinkProps extends InnerLinkLook {
  state: FightersState;
  to: Target;
}

/** the filters stay on the way to a thing of the list that shows, and to a similar list */
export function linkTo(state: FightersState, { kind, key, part, filters }: Target) {
  const isAlike = !filters && areAlike(kind, state.picks.value.kind);
  const place = isAlike ? { filters: state.filters.value, text: state.text.value } : { filters };
  return {
    href: addressOf({ kind, key, part, ...place }),
    onPick: () => state.pick({ kind, key }, { part, filters }),
  };
}

/** a link of any look */
export const PageLink: FunctionComponent<PageLinkProps> = ({ state, to, ...look }) => (
  <InnerLink {...linkTo(state, to)} {...look} />
);

if (import.meta.env.MODE === "development") {
  PageLink.displayName = "PageLink";
}
