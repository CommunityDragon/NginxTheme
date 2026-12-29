// A link to another champion, item, rune or augment, which this page shows itself.
import type { FunctionComponent } from "preact";
import { InnerLink, type InnerLinkLook } from "../../../components/InnerLink";
import { addressOf, type Picks, picksFrom } from "../state/address";
import type { NumbersState } from "../state/numbers";

/** PageLink's props */
export interface PageLinkProps extends InnerLinkLook {
  state: NumbersState;
  to: Partial<Picks>;
}

/** a link that keeps the page's mode, the patch it compares with and, among one kind, the history */
export const PageLink: FunctionComponent<PageLinkProps> = ({ state, to, ...look }) => {
  const href = addressOf(picksFrom(state.picks.value, to));
  return <InnerLink href={href} onPick={() => state.pick(to)} {...look} />;
};

if (import.meta.env.MODE === "development") {
  PageLink.displayName = "PageLink";
}
