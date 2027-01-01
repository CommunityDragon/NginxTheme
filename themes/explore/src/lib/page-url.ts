// Addresses in this edition. The theme writes every address as the global site has it
// ("/lol/?view=skins"). Under /cn/ a page's link needs the base in front; files are the same on both.
// Links in JSX get it on their own (core/ext/runtime.ts); a link set by hand calls pageUrl().

import { viewLink } from "./view-root.ts";

/** the page's address in this edition: "/lol/latest/" is "/cn/lol/latest/" under /cn/. An address
 *  that already has the base, and one of another site, stays as it is */
export const pageUrl = (url: string) => {
  const { base } = window.CD;
  const isOnSite = url.startsWith("/") && !url.startsWith("//");
  if (!isOnSite) {
    return url;
  }
  const page = url.includes("/latest/?") ? viewLink(url) : url;
  return base && !`${page}/`.startsWith(`${base}/`) ? base + page : page;
};
