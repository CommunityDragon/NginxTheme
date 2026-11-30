// window.CD: what boot publishes for the inline calls in the shell and for core and extensions
// (CDGlobal, types.d.ts). The modules it is made of import it back for CD.L, CD.sz and the like, which
// they only read once they run; so this one is the single place that wires them together.
import { crumbs } from "./crumbs";
import { get, set } from "./dom";
import { dt, e, nm, sz } from "./listing";
import { lang } from "./locale";
import { g, gr, pt, r0, seg, st, vw, xo } from "./route";
import { heroFill, hk, searchLabels, versions } from "./shell";
import { f, t, tn } from "./text";

export const CD: CDGlobal = {
  pt,
  st,
  g,
  gr,
  r: r0,
  vw,
  xo,
  lang,
  seg,
  n: 0,
  big: false,
  t,
  f,
  tn,
  get,
  set,
  nm,
  hk,
  h: heroFill,
  s: searchLabels,
  v: versions,
  c: crumbs,
  dt,
  e,
  sz,
};
window.CD = CD;
