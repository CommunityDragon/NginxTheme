// The address that a 3D view reads at its start and keeps up to date. It is the page's own, but for a view in a
// frame on somebody else's page: that must not touch the history, which is the page's around it (src/embed).

export interface PageAddress {
  now(): Pick<Location, "pathname" | "search" | "hash">;
  /** what shows has changed; the way back stays the same. `url` may be only a hash, or begin with "?" */
  write(url: string): void;
}

/** of this page */
export const pageAddress: PageAddress = {
  now: () => location,
  write: (url) => history.replaceState(history.state, "", url),
};
