// Addresses in this edition. The theme writes every address as the global site has it
// ("/lol/?view=skins"). Under /cn/ a page's link needs the base in front; files are the same on both. A page of an
// extension opens over the one that is there, so a link to one has its route: "/lol/#/skins" (lib/route-address.ts).
// Links in JSX get it on their own (core/ext/runtime.ts); a link set by hand calls pageUrl().
import { type RouteTable, routeLink } from "./route-address.ts";
import { viewLink } from "./view-root.ts";

let routes: RouteTable | undefined;

/** core's; a frame on somebody else's page has none, whose links open the whole page (src/embed) */
export const setRoutes = (table: RouteTable) => {
  routes = table;
};

/** the page's address in this edition: "/lol/latest/" is "/cn/lol/latest/" under /cn/. An address
 *  that already has the base, and one of another site, stays as it is */
export const pageUrl = (url: string) => {
  const isOnSite = /^(?:\/(?!\/)|\?)/.test(url);
  if (!isOnSite) {
    return url;
  }
  const { base } = window.CD;
  const own = withoutBase(url);
  const page = routes ? routeLink(routes, own, window.CD.pathname) : viewLink(own);
  return page.startsWith("/") ? base + page : page;
};

/** an address of this edition as the global site has it */
export function withoutBase(url: string) {
  const { base } = window.CD;
  return base && /^(?:$|[/?#])/.test(url.startsWith(base) ? url.slice(base.length) : "-")
    ? url.slice(base.length) || "/"
    : url;
}
