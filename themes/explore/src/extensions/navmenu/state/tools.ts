// The Tools menu: what this site can show of the current game besides its files. The shell has
// only the Extensions link, which every game has; the others are put before it here, because the
// critical path has no bytes left for them.
import { t } from "../../../api";
import { escapeHtml } from "../../../lib/html";
import { onAbort } from "./restore";
import { icon } from "./words";

/** a tool: a view (?view=) of a game */
interface Tool {
  /** the view's name */
  view: string;
  /** its title's key, when it is not tools.<view> */
  title?: string;
  icon: string;
  /** the text's key, when it is not tools.<view>Desc */
  text?: string;
  /** the folder the view opens in, below the patch; left out: the patch itself */
  folder?: string;
}

/** a tool and the game it belongs to, "" for one of all games on the home page */
type GameTool = [game: string, tool: Tool];

const CHANGES: Tool = { view: "changes", icon: "changes", text: "views.changes" };
const FIND: Tool = { view: "find", icon: "scan" };
const INSIDE: Tool = { view: "inside", icon: "search" };

const NUMBERS: Tool = { view: "numbers", icon: "sword" };
const SKINS: Tool = { view: "skins", icon: "shirt" };
const SOUNDS: Tool = { view: "sounds", icon: "voice" };
const MODEL: Tool = { view: "model", icon: "cube", folder: "game/data/characters/ahri/" };
const MAP: Tool = { view: "map", icon: "map", folder: "game/data/maps/mapgeometry/map11/" };
const INTERFACE: Tool = { view: "interface", icon: "panels" };
const SHORT_LINKS: Tool = { view: "cdn", icon: "link" };

const TFT_SET: Tool = { view: "tftset", icon: "sword" };
const COLLECTION: Tool = { view: "collection", icon: "shirt" };
const MODELS: Tool = { view: "models", icon: "cube" };
const TFT_PLANNER: Tool = { view: "tftplan", icon: "layers", text: "views.tftplan" };

const AGENTS: Tool = { view: "agents", icon: "sword" };
const FIGHTERS: Tool = { view: "fighters", icon: "sword" };
const CARDS: Tool = { view: "cards", icon: "sword" };

/** the 3D models of a game that is not the first to have them */
const modelsOf = (game: string): Tool => ({
  ...MODELS,
  title: `tools.models_${game}`,
  text: `views.models_${game}`,
});

/** the maps of a game that has them on its versions and not in a folder */
const mapsOf = (game: string): Tool => ({
  view: "map",
  icon: "map",
  title: `tools.map_${game}`,
  text: `views.map_${game}`,
});

const TOOLS: Record<string, Tool[]> = {
  lol: [NUMBERS, SKINS, MODEL, MAP, INTERFACE, SOUNDS, CHANGES, FIND, INSIDE, SHORT_LINKS],
  tft: [
    TFT_SET,
    COLLECTION,
    MODELS,
    TFT_PLANNER,
    INTERFACE,
    { ...SOUNDS, title: "tools.sounds_tft", text: "views.sounds_tft" },
    CHANGES,
    FIND,
    INSIDE,
    SHORT_LINKS,
  ],
  val: [
    AGENTS,
    modelsOf("val"),
    mapsOf("val"),
    { ...SOUNDS, title: "tools.sounds_val", text: "views.sounds_val" },
    { ...CHANGES, text: "views.changes_val" },
    FIND,
    INSIDE,
    SHORT_LINKS,
  ],
  "2xko": [
    FIGHTERS,
    modelsOf("2xko"),
    mapsOf("2xko"),
    { ...SOUNDS, text: "views.sounds_2xko" },
    { ...CHANGES, text: "views.changes_2xko" },
    FIND,
    INSIDE,
    SHORT_LINKS,
  ],
  lor: [
    CARDS,
    modelsOf("lor"),
    { ...SOUNDS, title: "tools.sounds_lor", text: "views.sounds_lor" },
    { ...CHANGES, text: "views.changes_lor" },
    FIND,
    INSIDE,
    SHORT_LINKS,
  ],
};

/** the home page's: some of every game */
const MIXED: GameTool[] = [
  ["lol", NUMBERS],
  ["lol", SKINS],
  ["lol", MODEL],
  ["lol", MAP],
  ["lol", SOUNDS],
  ["lol", CHANGES],
  ["tft", TFT_SET],
  ["tft", MODELS],
  ["val", AGENTS],
  ["2xko", FIGHTERS],
  ["lor", CARDS],
  ["", FIND],
  ["lol", INSIDE],
  ["lol", SHORT_LINKS],
];

/** the tools for the page's game, or the mix on the home page and in a game without its own */
function toolsOfPage(): GameTool[] {
  const { pageType, gameRoot } = window.CD;
  const own = pageType === "home" ? undefined : TOOLS[gameRoot];
  return own ? own.map((tool) => [gameRoot, tool]) : MIXED;
}

/** a tool's link, in the markup of the shell's menus */
function toolLink([game, tool]: GameTool, channel: string): HTMLAnchorElement {
  const link = document.createElement("a");
  const folder = game ? `/${game}/${channel}/${tool.folder ?? ""}` : "/";
  link.href = `${folder}?view=${tool.view}`;
  link.classList.toggle("on", window.CD.view === tool.view);

  const title = escapeHtml(t(tool.title ?? `tools.${tool.view}`));
  const text = escapeHtml(t(tool.text ?? `tools.${tool.view}Desc`));
  link.innerHTML = `${icon(tool.icon)}<span class=tx><span>${title}</span><small>${text}</small></span>`;
  return link;
}

/** puts the tools of the page's game into the Tools menu */
export function addTools(signal: AbortSignal) {
  const extensions = document.querySelector("#tpop > a");
  if (!extensions) {
    return;
  }

  // the test server's files stay the test server's
  const channel = location.pathname.split("/")[2] === "pbe" ? "pbe" : "latest";
  for (const tool of toolsOfPage()) {
    const link = toolLink(tool, channel);
    extensions.before(link);
    // turned off: the menu has the link the shell's markup has
    onAbort(signal, () => link.remove());
  }
}
