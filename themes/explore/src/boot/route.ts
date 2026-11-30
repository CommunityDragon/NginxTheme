// Where the page is: path, game root, page type and view. Everything below reads these.
import { getStored } from "./dom";
import { prefs } from "./prefs";

/** location.pathname, still encoded */
export const pathname = location.pathname;
/** the decoded path segments (a malformed escape stays as it is) */
export const segments = pathname
  .split("/")
  .filter(Boolean)
  .map((segment) => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  });
/** the page's query parameters */
export const searchParams = new URLSearchParams(location.search);
const gameParam = searchParams.get("game") || "";
/** the file the BIN viewer opens (?bin=ahri.bin), "" for none */
export const bin = searchParams.get("bin") || "";
/** the special view on a folder URL (?view=cdn, ?bin= gives "bin", or a path view), "" for the
 *  plain listing; core/route.ts picks the extension for it */
export let view = (searchParams.get("view") || (bin ? "bin" : "")).replace(/\W/g, "");
// every game is served from its own root: /lol/latest/…, /val/latest/…, /tft/18.7.0/…
const GAME_ROOT_PATTERN = __GR__;
/** the page's game root segment ("lol", "val"…), "" outside every game root */
export const gameRoot = GAME_ROOT_PATTERN.test(segments[0]) ? segments[0] : "";
/** the root of a game other than the main one (its own art and export versions, no League
 *  blocks); "" for the main game */
export const otherGameRoot = gameRoot === __MAIN__ ? "" : gameRoot;
/** the segments below the game root: [channel, ...folders] */
export const pathBelowGameRoot = gameRoot ? segments.slice(1) : segments;
/** a channel segment: latest, pbe or a version number */
export const CHANNEL_PATTERN = /^(latest|pbe|\d+(?:\.\d+)+)$/;
/** the page type (types.d.ts PageType), settled below */
export let pageType = "dir" as PageType;
/** the game key: the other game's root, else the main game */
export const game = otherGameRoot || __MAIN__;
// path views: a game's folders that open as a view (core/route.ts loads its extension; the game's
// manifest lists them), decided here so html.has-view-* hides the listing from the first paint.
// ?view=files is a view's plain listing.
if (!view && __VIEW_GAME__(gameRoot) && CHANNEL_PATTERN.test(pathBelowGameRoot[0] || "")) {
  const folderPath = `${pathBelowGameRoot.slice(1).join("/")}/`;
  view = __VIEW__(gameRoot, folderPath);
}
if (view === "files") view = "";
/** the extensions off for this page (CD.disabledExtensions): the user's switches (Settings, cd.ext
 *  {"<id>":0|1}) over the defaults; a required one never is. A view whose extension is off is the
 *  plain listing, and the classes that reserve an off one's space (classes.ts) are never set. */
export const disabledExtensions: Record<string, 1> = {};
{
  let switches: Record<string, number> = {};
  try {
    switches = JSON.parse(getStored("cd.ext") || "{}") || {};
  } catch {}
  for (const id of __EXT__.offByDefault) if (switches[id] !== 1) disabledExtensions[id] = 1;
  for (const id in switches)
    if (switches[id] === 0 && !__EXT__.required.includes(id)) disabledExtensions[id] = 1;
}
if (disabledExtensions[__EXT__.viewOwners[view]]) view = "";
// a tool view (?view=cdn, ?view=docs, ?bin=) is a "dir" page wherever it is opened.
/** the status a status page was sent for, 0 on any other. 404.html and 500.html (nginx's
 *  error_page, served at the URL asked for) set window.CDS before this runs; both are "nf"
 *  pages. */
export const status = (window as { CDS?: number }).CDS || 0;
/** an old /?game=<root> link is being sent on to its root; nothing else may run */
export let isRedirecting = false;
if (status) {
  pageType = "nf";
  view = "";
} else if (pathname === "/" && !view) {
  // a coming-soon link from before the game was exported (/?game=lor): it has its own root now.
  // stop() ends the parse here, so none of the home page's CSS, core, analytics, ads or images
  // load (it also aborts what the preload scanner already asked for). Nothing below may
  // document.write: that would open a new document and cancel the redirect.
  isRedirecting = GAME_ROOT_PATTERN.test(gameParam);
  if (isRedirecting) {
    // biome-ignore lint/style/noRestrictedGlobals: window.stop(), as said above
    stop();
    location.replace(`/${gameParam}/`);
  }
  pageType = "home";
} else if (
  !view &&
  gameRoot &&
  pathBelowGameRoot.length < 2 &&
  (!pathBelowGameRoot[0] || CHANNEL_PATTERN.test(pathBelowGameRoot[0]))
)
  pageType = "game";

/** ?view=grid|list is a display mode of the plain listing, not a view: html.is-grid-view (grid
 *  extension). No param and no saved pref ("" here, "auto"): CD.enhanceListing() picks grid for
 *  all-image folders and skin folders. */
export const displayMode =
  view === "grid" || view === "list"
    ? view
    : !view && /^(grid|list)$/.test(prefs.view || "")
      ? (prefs.view as string)
      : "";
if (displayMode) view = "";
/** auto mode (no ?view=, no saved pref): skin folders, and image folders CD.enhanceListing found
 *  before (cd.gv), start as a grid; CD.enhanceListing decides a first visit */
export const autoGrid = !displayMode && pageType === "dir" && !view;
/** the cd.ver key of a channel: "lol/latest", "val/latest"; the main game's outside a game root */
export const versionKey = (channel: string) => `${gameRoot || __MAIN__}/${channel}`;
