// Where the page is: its version and its folder. The page type (home | game | dir) is decided by the inline boot
// script before the first paint (window.CD.pageType). What an extension shows over the page has an address of its own
// behind the #, which is router.ts's: "/lol/#/champions/ahri", "/val/latest/game/#/bin/a.bin".
//
// ?view=grid and ?view=list are no pages but the two ways to show the folder's list: boot.ts turns them into the
// html.is-grid-view display mode (src/extensions/grid). With ?embed=1 a view is alone in a frame on somebody else's
// page (src/embed), and is the whole page there (CD.view).

/** a patch segment: latest, pbe or a version number */
export const PATCH_PATTERN = /^(latest|pbe|\d+(?:\.\d+)+)$/;

/** where the page is within its game, or what one of an extension's pages is about: patch and folder */
export interface Route {
  /** the version whose files it is about: "lol/latest", "lol/16.23", "val/latest", "tft/18.7"; "" outside a patch */
  patch: string;
  /** the channel search and tools fall back to outside a patch: "lol/latest" or "val/latest" */
  home: string;
  /** folder inside the patch, "" or ending in "/" */
  prefix: string;
  /** which view of the extension a page of it is, "" for the page under it */
  view: string;
  /** the folder's address: "/lol/latest/game/"; that of a page is the folder whose files it reads */
  folder: string;
}

/** the page's route, from what boot decided (CD) */
export const route = (CD: CDGlobal): Route => ({
  ...placeIn(CD.segments, CD.gameRoot, CD.pageType === "nf"),
  view: CD.view,
  folder: CD.pathname,
});

/** the route of a page of an extension that reads this folder */
export const routeOf = (folder: string, view: string): Route => {
  const segments = folder.split("/").filter(Boolean).map(decodeURIComponent);
  return { ...placeIn(segments, segments[0] ?? "", false), view, folder };
};

function placeIn(segments: string[], gameRoot: string, isMissing: boolean) {
  const [channel = "", ...rest] = gameRoot ? segments.slice(1) : [];
  const patch = PATCH_PATTERN.test(channel) ? `${gameRoot}/${channel}` : "";
  return {
    patch,
    home: `${gameRoot || "lol"}/latest`,
    // a missing URL has no folder to scope to: search and tools take the whole patch
    prefix: patch && rest.length && !isMissing ? `${rest.join("/")}/` : "",
  };
}

/** "/lol/latest/": the root for files, including on a live view at "/lol/" */
export const patchRoot = (CD: CDGlobal) => {
  const current = route(CD);
  return `/${current.patch || current.home}/`;
};
