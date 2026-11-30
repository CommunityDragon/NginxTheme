// window.CD: what boot publishes for the inline calls in the shell and for core and extensions
// (CDGlobal, types.d.ts). The modules it is made of import it back for CD.dictionary, CD.formatSize and the like, which
// they only read once they run; so this one is the single place that wires them together.
import { crumbs } from "./crumbs";
import { get, set } from "./dom";
import { dt, e, nm, sz } from "./listing";
import { lang } from "./locale";
import { g, gr, pt, r0, seg, st, vw, xo } from "./route";
import { heroFill, hk, searchLabels, versions } from "./shell";
import { f, t, tn } from "./text";

export const CD: CDGlobal = {
  pageType: pt,
  status: st,
  game: g,
  otherGameRoot: gr,
  gameRoot: r0,
  view: vw,
  disabledExtensions: xo,
  lang,
  segments: seg,
  rowCount: 0,
  isBigListing: false,
  t,
  format: f,
  tn,
  getStored: get,
  setStored: set,
  splitFileName: nm,
  setHeroClasses: hk,
  fillHero: heroFill,
  fillSearchLabels: searchLabels,
  fillVersions: versions,
  fillCrumbs: crumbs,
  formatDate: dt,
  enhanceListing: e,
  formatSize: sz,
};
window.CD = CD;
