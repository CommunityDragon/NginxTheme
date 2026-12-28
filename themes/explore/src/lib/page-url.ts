// Addresses in this edition. The theme writes every address as the global site has it
// ("/lol/latest/"). Under /cn/ a page's link needs the base in front; files are the same on both.
// Links in JSX get it on their own (core/ext/runtime.ts); a link set by hand calls pageUrl().

/** the page's address in this edition: "/lol/latest/" is "/cn/lol/latest/" under /cn/. An address
 *  that already has the base, and one of another site, stays as it is */
export const pageUrl = (url: string) => {
  const { base } = window.CD;
  const isOnSite = url.startsWith("/") && !url.startsWith("//");
  return isOnSite && !`${url}/`.startsWith(`${base}/`) ? base + url : url;
};
