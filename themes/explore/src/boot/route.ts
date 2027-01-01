// Where the page is: path, game root, page type and view. Everything below reads these.
import { getStored } from "./dom";
import { base, pathname } from "./edition";
import { prefs } from "./prefs";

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
// every game is served from its own root: /lol/latest/…, /val/latest/…, /tft/18.7/…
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
/** the game key: the other game's root, else the main game */
export const game = otherGameRoot || __MAIN__;
/** the extensions off for this page (CD.disabledExtensions): the user's switches (Settings, cd.ext
 *  {"<id>":0|1}) over the defaults; a required one never is. A view whose extension is off is the
 *  plain listing, and the classes that reserve an off one's space (classes.ts) are never set. */
export const disabledExtensions = offExtensions();
/** the status a status page was sent for, 0 on any other. 404.html and 500.html (nginx's
 *  error_page, served at the URL asked for) set window.CDS before this runs; both are "nf"
 *  pages. */
export const status = (window as { CDS?: number }).CDS || 0;
/** the view the URL asks for, "" for none; may still be grid or list, a display mode */
const askedView = status ? "" : urlView();
/** the page type (types.d.ts PageType) */
export const pageType = pickPageType();
/** an old /?game=<root> link is being sent on to its root; nothing else may run */
export const isRedirecting = pageType === "home" && GAME_ROOT_PATTERN.test(gameParam);

if (isRedirecting) {
  // a coming-soon link from before the game was exported (/?game=lor): it has its own root now.
  // stop() ends the parse here, so none of the home page's CSS, core, tags or images load (it
  // also aborts what the preload scanner already asked for). Nothing below may document.write:
  // that would open a new document and cancel the redirect.
  // biome-ignore lint/style/noRestrictedGlobals: window.stop(), as said above
  stop();
  location.replace(`${base}/${gameParam}/`);
}

/** ?view=grid|list is a display mode of the plain listing, not a view: html.is-grid-view (grid
 *  extension). No param and no saved pref ("" here, "auto"): CD.enhanceListing() picks grid for
 *  all-image folders and skin folders. */
export const displayMode = pickDisplayMode();
/** the special view on a folder URL (?view=cdn, ?bin= gives "bin", or a path view), "" for the
 *  plain listing; core/route.ts picks the extension for it */
export const view = displayMode ? "" : askedView;

/** the view is the whole page: the folder's list is not shown, and not kept */
export const hasNoList =
  __EXT__.wholePageViews.includes(view) ||
  (view === "map" && (gameRoot === "val" || gameRoot === "2xko"));

/** auto mode (no ?view=, no saved pref): skin folders, and image folders CD.enhanceListing found
 *  before (cd.gv), start as a grid; CD.enhanceListing decides a first visit */
export const autoGrid = !displayMode && pageType === "dir" && !view;
/** the cd.ver key of a channel: "lol/latest", "val/latest"; the main game's outside a game root */
export const versionKey = (channel: string) => `${gameRoot || __MAIN__}/${channel}`;

/** the user's switches (cd.ext) over the extensions off by default; a required one stays on */
function offExtensions() {
  const off: Record<string, 1> = {};
  const switches = savedSwitches();
  for (const id of __EXT__.offByDefault) {
    if (switches[id] !== 1) {
      off[id] = 1;
    }
  }
  for (const id in switches) {
    if (switches[id] === 0 && !__EXT__.required.includes(id)) {
      off[id] = 1;
    }
  }
  return off;
}

function savedSwitches(): Record<string, number> {
  try {
    return JSON.parse(getStored("cd.ext") || "{}") || {};
  } catch {
    return {};
  }
}

/** ?view=, ?bin= ("bin") or a path view; "" for ?view=files (a view's plain listing) and for a
 *  view whose extension is off */
function urlView() {
  const fromQuery = (searchParams.get("view") || (bin ? "bin" : "")).replace(/\W/g, "");
  const asked = fromQuery || pathView();
  const isOff = disabledExtensions[__EXT__.viewOwners[asked]] === 1;
  if (asked === "files" || isOff) {
    return "";
  }
  return asked;
}

/**
 * The view a game's folder opens as (core/route.ts loads its extension; the game's manifest lists
 * them), decided here so html.has-view-* hides the listing from the first paint. The build replaces
 * __VIEW_GAME__ and __VIEW__ line by line, so each call keeps plain names on one line.
 */
function pathView() {
  const channel = pathBelowGameRoot[0] || "";
  if (!__VIEW_GAME__(gameRoot) || !CHANNEL_PATTERN.test(channel)) {
    return "";
  }
  const folderPath = `${pathBelowGameRoot.slice(1).join("/")}/`;
  return __VIEW__(gameRoot, folderPath);
}

/** a status page is "nf"; "/" the home page; a game root or channel with no view the game's home;
 *  every other page, a tool view (?view=cdn, ?view=docs, ?bin=) included, a "dir" page */
function pickPageType(): PageType {
  if (status) {
    return "nf";
  }
  if (pathname === "/" && askedView === "") {
    return "home";
  }
  const channel = pathBelowGameRoot[0] || "";
  const isChannelHome =
    pathBelowGameRoot.length < 2 && (channel === "" || CHANNEL_PATTERN.test(channel));
  if (askedView === "" && gameRoot !== "" && isChannelHome) {
    return "game";
  }
  return "dir";
}

/** ?view=grid|list, else (no view) a saved grid or list pref, else "" */
function pickDisplayMode() {
  if (askedView === "grid" || askedView === "list") {
    return askedView;
  }
  const savedMode = prefs.view || "";
  if (askedView === "" && /^(grid|list)$/.test(savedMode)) {
    return savedMode;
  }
  return "";
}
