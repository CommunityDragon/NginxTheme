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
export const PageLink: FunctionComponent<PageLinkProps> = ({ state, to, ...look }) => {
  const isSameList = to.kind === state.picks.value.kind;
  const place = isSameList ? { filters: state.filters.value, text: state.text.value } : {};
  return (
    <InnerLink href={addressOf({ ...to, ...place })} onPick={() => state.pick(to)} {...look} />
  );
};

if (import.meta.env.MODE === "development") {
  PageLink.displayName = "PageLink";
}
