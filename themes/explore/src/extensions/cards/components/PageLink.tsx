// A link to another list or thing, which this page shows itself.
import type { FunctionComponent } from "preact";
import { InnerLink, type InnerLinkLook } from "../../../components/InnerLink";
import { addressOf, type Picks } from "../state/address";
import type { CardsState } from "../state/cards";

/** PageLink's props */
export interface PageLinkProps extends InnerLinkLook {
  state: CardsState;
  to: Picks;
}

/** the filters stay on the way to a thing of the list that shows */
export function linkTo(state: CardsState, to: Picks) {
  const isSameList = to.kind === state.picks.value.kind;
  const place = isSameList ? { filters: state.filters.value, text: state.text.value } : {};
  return { href: addressOf({ ...to, ...place }), onPick: () => state.pick(to) };
}

/** a link of any look */
export const PageLink: FunctionComponent<PageLinkProps> = ({ state, to, ...look }) => (
  <InnerLink {...linkTo(state, to)} {...look} />
);

if (import.meta.env.MODE === "development") {
  PageLink.displayName = "PageLink";
}
