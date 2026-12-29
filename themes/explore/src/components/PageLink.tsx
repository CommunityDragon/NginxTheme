// A link to another list or thing of a view with lists (lib/list-pages), which the view shows itself.
import { InnerLink, type InnerLinkLook } from "./InnerLink";

/** PageLink's props */
export interface PageLinkProps<Target> extends InnerLinkLook {
  /** the view's state, which knows the address */
  state: { linkTo: (to: Target) => { href: string; onPick: () => void } };
  to: Target;
}

/** a link of any look */
export function PageLink<Target>({ state, to, ...look }: PageLinkProps<Target>) {
  return <InnerLink {...state.linkTo(to)} {...look} />;
}

if (import.meta.env.MODE === "development") {
  PageLink.displayName = "PageLink";
}
