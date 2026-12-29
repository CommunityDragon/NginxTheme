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

/** a link that keeps the page's mode, and the patch it compares with */
export const PageLink: FunctionComponent<PageLinkProps> = ({ state, to, ...look }) => {
  const { mode, since } = state.picks.value;
  const href = addressOf({ mode, since, ...to });
  return <InnerLink href={href} onPick={() => state.pick(to)} {...look} />;
};

if (import.meta.env.MODE === "development") {
  PageLink.displayName = "PageLink";
}
