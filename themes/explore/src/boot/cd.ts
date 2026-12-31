// window.CD: what boot publishes for the inline calls in the shell and for core and extensions
// (CDGlobal, types.d.ts). Nothing in boot imports this file back: a module that needs a value only
// set later (CD.dictionary, from the language's script) reads window.CD when it runs.
import { crumbs } from "./crumbs";
import { formatDate, formatSize } from "./dates";
import { getStored, setStored } from "./dom";
import { base, edition, pathname } from "./edition";
import { embeddedView } from "./embed";
import { enhanceListing } from "./listing";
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
import { splitFileName } from "./rows";
import { fillHero, fillSearchLabels, fillVersions, setHeroClasses } from "./shell";
import { format, t, tn } from "./text";

/** the page's window.CD; the language's dictionary script adds CD.dictionary to it */
export const CD: CDGlobal = {
  edition,
  base,
  pathname,
  // a folder that is not there has a view in a frame as well, which says so
  pageType: embeddedView ? "dir" : pageType,
  status,
  game,
  otherGameRoot,
  gameRoot,
  view: embeddedView || view,
  isEmbedded: embeddedView !== "",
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
