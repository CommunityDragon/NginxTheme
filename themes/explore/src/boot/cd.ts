// window.CD: what boot publishes for the inline calls in the shell and for core and extensions
// (CDGlobal, types.d.ts). The modules it is made of import it back for CD.dictionary,
// CD.formatSize and the like, which they only read once they run; so this one is the single place
// that wires them together.
import { crumbs } from "./crumbs";
import { getStored, setStored } from "./dom";
import { enhanceListing, formatDate, formatSize, splitFileName } from "./listing";
import { lang } from "./locale";
import {
  disabledExtensions,
  game,
  gameRoot,
  otherGameRoot,
  pageType,
  segments,
  status,
  view,
} from "./route";
import { fillHero, fillSearchLabels, fillVersions, setHeroClasses } from "./shell";
import { format, t, tn } from "./text";

/** the page's window.CD; the language's dictionary script adds CD.dictionary to it */
export const CD: CDGlobal = {
  pageType,
  status,
  game,
  otherGameRoot,
  gameRoot,
  view,
  disabledExtensions,
  lang,
  segments,
  rowCount: 0,
  isBigListing: false,
  t,
  format,
  tn,
  getStored,
  setStored,
  splitFileName,
  setHeroClasses,
  fillHero,
  fillSearchLabels,
  fillVersions,
  fillCrumbs: crumbs,
  formatDate,
  enhanceListing,
  formatSize,
};
window.CD = CD;
