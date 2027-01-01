// Route table. Page type (home | game | dir) is decided by the inline boot script before first
// paint (window.CD.pageType); this file maps a URL to the *view* whose extension renders on top of,
// or instead of, the plain listing. Views are always folder URLs (nginx serves files raw, the theme
// only wraps directory listings), selected by a query parameter or by the folder path.
//
//   URL                                                          view       extension
//   /lol/latest/game/assets/characters/ahri/?bin=ahri.bin        bin        src/extensions/bin
//   /val/?view=cdn&agent=wushu, &show=agent, &q=jett             cdn        src/extensions/cdn (all five games)
//   /lol/?view=docs                                              docs       src/extensions/docs
//   /lol/latest/plugins/rcp-be-lol-game-data/global/default/v1/champions/  champion
//   /lol/?view=find&q=red+potion, &like=…, and on /              find       src/extensions/find
//   /lol/?view=inside&q=ahri                                     inside     src/extensions/inside
//   /lol/?view=sounds&champion=ahri                              sounds     src/extensions/sounds
//   /lol/16.24/?view=changes, &champion=ahri, &files=game        changes    src/extensions/changes
//   /lol/?view=numbers&champion=ahri&level=11                    numbers    src/extensions/numbers
//   /lol/?view=skins&skin=103015                                 skins      src/extensions/skins
//   /lol/16.24/game/?view=compare&file=a.json&with=16.23         compare    src/extensions/compare
//   .../v1/?view=runes (perks.json lives in .../v1/)                         runes
//   /lol/latest/game/assets/loadouts/summoneremblems/            emblem
//   /lol/latest/plugins/rcp-fe-lol-static-assets/global/default/ranked-emblem/ emblem
//   /lol/latest/game/data/characters/ahri/?view=model#skin=7     model
//   /lol/latest/game/data/maps/mapgeometry/map11/?view=map       map        src/extensions/map
//   /val/?view=map&map=ascent#at=…, #eyes=…, /2xko/…             map        src/extensions/map
//   /tft/?view=tftset&champion=elise&stars=2, &show=shop         tftset     src/extensions/tftset
//   /tft/?view=collection&show=arenas, &arena=…                  collection src/extensions/collection
//   /lol/?view=interface&screen=itemshop, &picture=…             interface  src/extensions/interface (TFT too)
//   /tft/?view=models&model=elise19#clip=attack1                 models     src/extensions/models
//   /val/?view=models&model=ak_dragon&colour=ak_dragon_blue      models    src/extensions/models
//   /lor/?view=models&show=boards, &model=guardian_chip          models     src/extensions/models
//   /lol/12.4/?view=tftset                                       tftset, for a set from when TFT was a part of League
//   /lor/?view=cards&card=01DE012                                cards      src/extensions/cards
//   /2xko/?view=fighters&fighter=ahri                            fighters   src/extensions/fighters
//   /val/?view=agents&agent=wushu                                agents     src/extensions/agents
//   /lol/latest/cdragon/tft/ (or ?view=tftplan anywhere)         tftplan
//   /lol/?view=extensions&id=cdragon.palette                     extensions src/extensions/store
//   /lol/latest/game/?view=ext&id=cdragon.contact-sheet          ext        src/extensions/store
//
// An extension renders a view by declaring it: `contributes: { view: true }` in its manifest.ts
// (the view's name is the extension's id), or a list of names. The path views are matched in boot.ts (CD.view), with
// the query views, before the first paint. ?view=grid / ?view=list are not views: boot.ts turns
// them into the html.is-grid-view display mode of the plain listing (CD.view stays ""), rendered
// by src/extensions/grid; ?view=files is a path view's plain listing (CD.view "").

import { isPageView } from "../lib/view-root.ts";

/** a patch segment: latest, pbe or a version number */
export const PATCH_PATTERN = /^(latest|pbe|\d+(?:\.\d+)+)$/;

/** where the page is within its game: patch, folder and view */
export interface Route {
  /** The data version, including for a live view at the game root. "lol/latest", "lol/16.23", "val/latest", "tft/18.7"; "" outside a patch */
  patch: string;
  /** the channel search and tools fall back to outside a patch: "lol/latest" or "val/latest" */
  home: string;
  /** folder inside the patch, "" or ending in "/" */
  prefix: string;
  /** the view (the extension of that id renders it), "" for the plain listing */
  view: string;
}

/** the page's route, from what boot decided (CD) */
export function route(CD: CDGlobal): Route {
  const gameRoot = CD.gameRoot;
  const [first = "", ...rest] = gameRoot ? CD.segments.slice(1) : [];
  const home = `${gameRoot || "lol"}/latest`;
  // A view at the game root reads the live files. The bare root lists versions.
  const atRoot = gameRoot && CD.segments.length === 1 && isPageView(CD.view);
  const channel = atRoot ? "latest" : first;
  const patch = PATCH_PATTERN.test(channel) ? `${gameRoot}/${channel}` : "";
  // a missing URL has no folder to scope to: search and tools take the whole patch
  const prefix = patch && rest.length && CD.pageType !== "nf" ? `${rest.join("/")}/` : "";
  return {
    patch,
    home,
    prefix,
    // ?view=, ?bin= or a path view (League's folders above): boot.ts decides it before the first
    // paint, so html.has-view-<view> hides the listing the view replaces
    view: CD.view,
  };
}

/** "/lol/latest/": the root for files, including on a live view at "/lol/" */
export const patchRoot = (CD: CDGlobal) => {
  const current = route(CD);
  return `/${current.patch || current.home}/`;
};
