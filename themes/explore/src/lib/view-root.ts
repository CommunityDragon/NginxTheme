// A live view belongs to the game. Keep the channel in the version used for data and files.
const LIVE = /^(\/cn)?\/(lol|tft|val|2xko|lor)\/latest\/$/;

/** "/tft/latest/" becomes "/tft/". A folder below the version stays as it is. */
export const viewPath = (path: string) => path.replace(LIVE, "$1/$2/");

/** The start of a page address from a data version such as "tft/latest" or "tft/18.7". */
export const viewRoot = (version: string) => viewPath(`/${version}/`);

/** Display modes and tools tied to the files keep the folder address. */
export const isPageView = (view: string) =>
  Boolean(view) && !/^(?:grid|list|files|compare|bin|ext)$/.test(view);

/** Extensions can supply an absolute link or a folder action relative to the listing.
 *  Move just the page, preserving the query (including any file path) verbatim. */
export function viewLink(href: string, folder?: string) {
  const [address] = href.split("#", 1);
  const start = address.indexOf("?");
  if (start < 0) {
    return href;
  }
  const query = new URLSearchParams(address.slice(start));
  if (!isPageView(query.get("view") || "") || query.get("embed") === "1") {
    return href;
  }
  let target = href.slice(0, start);
  if (folder && /^(?:\.\.\/)*$/.test(target)) {
    target = new URL(target, `https://explore.communitydragon.org${folder}`).pathname;
  }
  const page = viewPath(target);
  return page === target ? href : page + href.slice(start);
}
