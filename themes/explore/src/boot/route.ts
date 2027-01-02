// Where the page is: path, game root and page type. Everything below reads these.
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
 *  {"<id>":0|1}) over the defaults; a required one never is. The classes that reserve an
 *  off one's space (classes.ts) are never set. */
export const disabledExtensions = offExtensions();
/** the status a status page was sent for, 0 on any other. 404.html and 500.html (nginx's
 *  error_page, served at the URL asked for) set window.CDS before this runs; both are "nf"
 *  pages. */
export const status = (window as { CDS?: number }).CDS || 0;
/** how to show the folder's list, asked for in the address */
const askedView = searchParams.get("view") || "";

/** a page of an extension is open over this one: its route behind the #, or an address from before there were routes.
 *  Which one that is, core finds out (core/router.ts) */
export const hasRoute =
  location.hash.startsWith("#/") || bin !== "" || !/^(grid|list|files|)$/.test(askedView);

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
/** auto mode (no ?view=, no saved pref): skin folders, and image folders CD.enhanceListing found
 *  before (cd.gv), start as a grid; CD.enhanceListing decides a first visit */
export const autoGrid = !displayMode && pageType === "dir";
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

/** a status page is "nf"; "/" the home page; a game root or channel the game's home; every other page a "dir" page */
function pickPageType(): PageType {
  if (status) {
    return "nf";
  }
  if (pathname === "/") {
    return "home";
  }
  const channel = pathBelowGameRoot[0] || "";
  const isChannelHome =
    pathBelowGameRoot.length < 2 && (channel === "" || CHANNEL_PATTERN.test(channel));
  if (gameRoot !== "" && isChannelHome) {
    return "game";
  }
  return "dir";
}

/** ?view=grid|list, else a saved grid or list pref, else "" */
function pickDisplayMode() {
  if (askedView === "grid" || askedView === "list") {
    return askedView;
  }
  const savedMode = prefs.view || "";
  if (/^(grid|list)$/.test(savedMode)) {
    return savedMode;
  }
  return "";
}
