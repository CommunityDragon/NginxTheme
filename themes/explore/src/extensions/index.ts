// Every extension in this folder, by id (its folder name): its manifest, which says when its code
// loads and what it adds, and its code, fetched on demand. Core's extension host (core/ext/host.ts)
// reads this list. A new extension is a folder with a manifest.ts and an index.ts(x), plus a line
// here; the build fails on a folder that is missing (tooling/extensions/manifests.ts). Games are
// extensions too, but they live in shared/games/ and the build adds them.
import type { Manifest, Module } from "../core/ext/api";
import bin from "./bin/manifest";
import cdn from "./cdn/manifest";
import champion from "./champion/manifest";
import details from "./details/manifest";
import docs from "./docs/manifest";
import emblem from "./emblem/manifest";
import grid from "./grid/manifest";
import land from "./land/manifest";
import navmenu from "./navmenu/manifest";
import notFound from "./nf/manifest";
import patch from "./patch/manifest";
import pins from "./pins/manifest";
import runes from "./runes/manifest";
import search from "./search/manifest";
import settings from "./settings/manifest";
import side from "./side/manifest";
import sort from "./sort/manifest";
import tftplan from "./tftplan/manifest";
import ver from "./ver/manifest";
import vlist from "./vlist/manifest";

/** an extension: what its manifest says, and its code */
export interface Extension {
  manifest: Manifest;
  load: () => Promise<Module>;
}

/** every extension by id, in id order */
export const extensions: Record<string, Extension> = {
  bin: { manifest: bin, load: () => import("./bin") },
  cdn: { manifest: cdn, load: () => import("./cdn") },
  champion: { manifest: champion, load: () => import("./champion") },
  details: { manifest: details, load: () => import("./details") },
  docs: { manifest: docs, load: () => import("./docs") },
  emblem: { manifest: emblem, load: () => import("./emblem") },
  grid: { manifest: grid, load: () => import("./grid") },
  land: { manifest: land, load: () => import("./land") },
  navmenu: { manifest: navmenu, load: () => import("./navmenu") },
  nf: { manifest: notFound, load: () => import("./nf") },
  patch: { manifest: patch, load: () => import("./patch") },
  pins: { manifest: pins, load: () => import("./pins") },
  runes: { manifest: runes, load: () => import("./runes") },
  search: { manifest: search, load: () => import("./search") },
  settings: { manifest: settings, load: () => import("./settings") },
  side: { manifest: side, load: () => import("./side") },
  sort: { manifest: sort, load: () => import("./sort") },
  tftplan: { manifest: tftplan, load: () => import("./tftplan") },
  ver: { manifest: ver, load: () => import("./ver") },
  vlist: { manifest: vlist, load: () => import("./vlist") },
};
