// Route table. Page type (home | game | soon | dir) is decided by the inline boot script before
// first paint (window.CD.pt); this file maps a URL to the *view island* that should render on top
// of, or instead of, the plain listing. Views are always folder URLs (nginx serves files raw, the
// theme only wraps directory listings), selected by a query parameter or by the folder path.
//
//   URL                                                          view       island folder
//   /latest/game/assets/characters/ahri/?bin=ahri.bin            bin        src/islands/bin
//   /latest/?view=cdn , /?view=docs                              cdn, docs  src/islands/cdn, docs
//   /latest/plugins/rcp-be-lol-game-data/global/default/v1/champions/      champion
//   /latest/plugins/rcp-be-lol-game-data/global/default/v1/perks.json lives in .../v1/; ?view=runes
//   /latest/game/assets/loadouts/summoneremblems/                emblem
//   /latest/plugins/rcp-fe-lol-static-assets/global/default/ranked-emblem/ emblem
//   /latest/cdragon/tft/ (or ?view=tftplan anywhere)             tftplan
//
// An island registers for a view by exporting `view: "<name>"` from its meta.ts (see islands.ts).
// ?view=grid / ?view=list are not views: boot.ts turns them into the html.gv display mode of the
// plain listing (CD.vw stays ""), rendered by src/islands/grid.

export const PATCH = /^(latest|pbe|\d+(?:\.\d+)+)$/;

/** folder path (after the patch, no leading slash) -> view, used when no ?view= is given */
const PATHS: [RegExp, string][] = [
  [
    /^plugins\/rcp-be-lol-game-data\/global\/[^/]+\/v1\/champions\/$/,
    "champion",
  ],
  [/^game\/assets\/loadouts\/summoneremblems\/$/, "emblem"],
  [
    /^plugins\/rcp-fe-lol-static-assets\/global\/[^/]+\/ranked-emblem\/$/,
    "emblem",
  ],
  [/^cdragon\/tft\/$/, "tftplan"],
];

export interface Route {
  /** "latest", "pbe", "16.23"; under a game root "val/latest", "tft/18.7.0"; "" outside a patch */
  patch: string;
  /** the channel search and tools fall back to outside a patch: "latest" or "val/latest" */
  home: string;
  /** folder inside the patch, "" or ending in "/" */
  prefix: string;
  /** view island to load, "" for the plain listing */
  view: string;
}

export function route(CD: CDGlobal): Route {
  const gr = CD.gr;
  const [first = "", ...rest] = gr ? CD.seg.slice(1) : CD.seg;
  const patch = PATCH.test(first) ? (gr ? `${gr}/${first}` : first) : "";
  const prefix = patch && rest.length ? `${rest.join("/")}/` : "";
  let view = CD.vw;
  // the path views are League's folders
  if (!view && patch && !gr)
    for (const [re, v] of PATHS) if (re.test(prefix)) view = v;
  return { patch, home: gr ? `${gr}/latest` : "latest", prefix, view };
}
