// A link to another champion, item, rune or augment, which this page shows itself.
import type { FunctionComponent } from "preact";
import { InnerLink, type InnerLinkLook } from "../../../components/InnerLink";
import { addressOf, type Picks } from "../state/address";
import type { NumbersState } from "../state/numbers";

/** PageLink's props */
export interface PageLinkProps extends InnerLinkLook {
  state: NumbersState;
  to: Partial<Picks>;
}

/** a link in the page's own mode */
export const PageLink: FunctionComponent<PageLinkProps> = ({ state, to, ...look }) => {
  const { mode } = state.picks.value;
  return <InnerLink href={addressOf({ mode, ...to })} onPick={() => state.pick(to)} {...look} />;
};

if (import.meta.env.MODE === "development") {
  PageLink.displayName = "PageLink";
}
