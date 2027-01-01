// How a listing shows is in its address: ?view= (grid), ?C= and ?O= (sort). A selected file has a history
// entry of its own (details), so the entry before it still has the address from before a change.

let shownSearch: string | undefined;

/** writes the address after the listing changed how it shows */
export function writeListingUrl(url: URL) {
  shownSearch = url.search;
  history.replaceState(history.state, "", url);
}

/** after Back or Forward to another entry of the same listing: it gets what the listing shows now */
export function carryListingUrl() {
  if (shownSearch !== undefined && location.search !== shownSearch) {
    history.replaceState(history.state, "", location.pathname + shownSearch + location.hash);
  }
}
