// A link to another champion, trait, item or augment, which this page shows itself.
import type { FunctionComponent } from "preact";
import { InnerLink, type InnerLinkLook } from "../../../components/InnerLink";
import { addressOf, type Picks } from "../state/address";
import type { SetState } from "../state/tftset";

/** PageLink's props */
export interface PageLinkProps extends InnerLinkLook {
  state: SetState;
  to: Picks;
}

/** a champion keeps the picked stars */
export const PageLink: FunctionComponent<PageLinkProps> = ({ state, to, ...look }) => (
  <InnerLink
    href={addressOf(to, to.kind === "champions" ? state.stars.value : 1)}
    onPick={() => state.pick(to)}
    {...look}
  />
);

if (import.meta.env.MODE === "development") {
  PageLink.displayName = "PageLink";
}
