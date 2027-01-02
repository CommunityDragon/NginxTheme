// The address that a view reads at its start and keeps up to date, as if the page had no other: "?view=numbers&champion=ahri".
// What the browser shows of a page of an extension is its route, "#/champions/ahri", which core translates
// (core/router.ts). A view in a frame on somebody else's page has one of its own: that must not touch the history,
// which is the page's around it (src/embed).
import { isPageView, viewPath } from "./view-root.ts";

export interface PageAddress {
  now(): Pick<Location, "pathname" | "search" | "hash">;
  /** what shows has changed; the way back stays the same. `url` may be only a hash, or begin with "?" */
  write(url: string): void;
}

/** the browser's own */
const ofBrowser: PageAddress = {
  now: () => location,
  write: (url) => history.replaceState(history.state, "", url),
};

let current = ofBrowser;

/** core's, for the pages of extensions */
export const setPageAddress = (address: PageAddress) => {
  current = address;
};

/** of this page; its path is without the base of the edition */
export const pageAddress: PageAddress = {
  now: () => current.now(),
  write: (url) => current.write(url),
};

/** the words of a view's address */
export const addressWords = () => new URLSearchParams(pageAddress.now().search);

/** the whole address to give to somebody else: a chat shows a picture of what it is about, which it can't for a route */
export function addressToShare() {
  const { pathname, search, hash } = pageAddress.now();
  const isPage = isPageView(new URLSearchParams(search).get("view") ?? "");
  const folder = isPage ? viewPath(pathname) : pathname;
  return location.origin + (current === ofBrowser ? "" : window.CD.base) + folder + search + hash;
}
