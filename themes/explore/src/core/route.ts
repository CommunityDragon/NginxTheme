// Route table. Page type (home | game | soon | dir) is decided by the inline boot script before
// first paint (window.CD.pt); this file maps a URL to the *view island* that should render on top
// of, or instead of, the plain listing. Views are always folder URLs (nginx serves files raw, the
// theme only wraps directory listings), selected by a query parameter or by the folder path.
//
//   URL                                                          view       island folder
//   /lol/latest/game/assets/characters/ahri/?bin=ahri.bin        bin        src/islands/bin
//   /lol/latest/?view=cdn , /lol/?view=docs                      cdn, docs  src/islands/cdn, docs
//   /lol/latest/plugins/rcp-be-lol-game-data/global/default/v1/champions/  champion
//   /lol/latest/plugins/rcp-be-lol-game-data/global/default/v1/perks.json lives in .../v1/; ?view=runes
//   /lol/latest/game/assets/loadouts/summoneremblems/            emblem
//   /lol/latest/plugins/rcp-fe-lol-static-assets/global/default/ranked-emblem/ emblem
//   /lol/latest/cdragon/tft/ (or ?view=tftplan anywhere)         tftplan
//
// An island registers for a view by exporting `view: "<name>"` from its meta.ts (see islands.ts).
// The path views are matched in boot.ts (CD.vw), with the query views, before the first paint.
// ?view=grid / ?view=list are not views: boot.ts turns them into the html.gv display mode of the
// plain listing (CD.vw stays ""), rendered by src/islands/grid; ?view=files is a path view's plain
// listing (CD.vw "").

export const PATCH = /^(latest|pbe|\d+(?:\.\d+)+)$/;

export interface Route {
  /** "lol/latest", "lol/16.23", "val/latest", "tft/18.7.0"; "" outside a patch */
  patch: string;
  /** the channel search and tools fall back to outside a patch: "lol/latest" or "val/latest" */
  home: string;
  /** folder inside the patch, "" or ending in "/" */
  prefix: string;
  /** view island to load, "" for the plain listing */
  view: string;
}

export function route(CD: CDGlobal): Route {
  const r = CD.r;
  const [first = "", ...rest] = r ? CD.seg.slice(1) : [];
  const patch = PATCH.test(first) ? `${r}/${first}` : "";
  // a missing URL has no folder to scope to: search and tools take the whole patch
  const prefix =
    patch && rest.length && CD.pt !== "nf" ? `${rest.join("/")}/` : "";
  return {
    patch,
    home: `${r && r !== "lol" ? r : "lol"}/latest`,
    prefix,
    // ?view=, ?bin= or a path view (League's folders above): boot.ts decides it before the first
    // paint, so html.vw-<view> hides the listing the view replaces
    view: CD.vw,
  };
}
