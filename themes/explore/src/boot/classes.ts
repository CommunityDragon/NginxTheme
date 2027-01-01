// The <html> classes (js, pt-<page type>, g-<game>, has-view-<view>, dark, p-*, is-notice-hidden,
// is-extension-off-<id> …) and --g, set before the first paint, plus the hero art's preload.
import { doc, getStored, html } from "./dom";
import { pathname } from "./edition";
import { embeddedView } from "./embed";
import { dark, prefs } from "./prefs";
import {
  autoGrid,
  disabledExtensions,
  displayMode,
  game,
  hasNoList,
  isRedirecting,
  otherGameRoot,
  pageType,
  pathBelowGameRoot,
  view,
} from "./route";

const GAME_COLORS: Record<string, string> = __COLOR__;
/** the classes set on <html>, before an off extension's are dropped (boot.ts reads
 *  "is-notice-hidden") */
export const htmlClasses = ["js", `pt-${pageType}`, `g-${game}`];

if (view) {
  htmlClasses.push("has-view", `has-view-${view}`);
}

// a view folded to its Files tab (components/ViewFrame.tsx) shows the listing under its tabs
if (view && !hasNoList && getStored(`cd.vw.${view}`) === "files") {
  htmlClasses.push("is-view-folded");
}

if (
  displayMode === "grid" ||
  (autoGrid &&
    (/game-data\/global\/[^/]+\/assets\/characters\/[^/]+\/skins\/$/.test(pathname) ||
      (getStored("cd.gv") || "").split("\n").includes(pathname)))
) {
  htmlClasses.push("is-grid-view");
}

// a game's root (/lol/, /tft/, /val/): the landing block lists every version, so the plain
// listing is hidden
if (pageType === "game" && !pathBelowGameRoot[0]) {
  htmlClasses.push("lroot");
}

// details panel column (filled by the details extension); the panel button / x toggles
// cd.prefs.nodet
if (pageType === "dir" && !view && !prefs.nodet) {
  htmlClasses.push("dp");
}

// a shared #f= link opens the phone sheet; its spacer under the list (main.css .has-shared-file) is
// there from the first paint, so selecting the file later moves nothing. The details extension
// drops the class
if (pageType === "dir" && !view && /^#f=./.test(location.hash)) {
  htmlClasses.push("has-shared-file");
}

if (dark) {
  htmlClasses.push("dark");
}

if (prefs.compact) {
  htmlClasses.push("p-compact");
}

if (prefs.noart) {
  htmlClasses.push("p-noart");
}

if (Date.now() - Number(getStored("cd.notice") || 0) < 14 * 864e5) {
  htmlClasses.push("is-notice-hidden");
}

// is-extension-off-<id>: an extension is off (CSS hides what would open it)
for (const id in disabledExtensions) {
  htmlClasses.push(`is-extension-off-${id}`);
}

html.className = htmlClasses
  .filter((className) => !disabledExtensions[__EXT__.classOwners[className]])
  .join(" ");

html.style.setProperty("--g", GAME_COLORS[game]);

// iPhone Safari 26+, in the browser: main.css (html.edge) keeps the window's scroll native and
// lays the nav out so its blur reaches behind the status bar (#nx, #no, #nw).
{
  const userAgent = navigator.userAgent;
  const safariVersion = +(/Version\/(\d+)/.exec(userAgent)?.[1] ?? 0);
  if (
    /iPhone|iPod/.test(userAgent) &&
    /Safari\//.test(userAgent) &&
    safariVersion >= 26 &&
    !(
      matchMedia("(display-mode:standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone
    )
  ) {
    html.classList.add("edge");
  }
}

/** the hero art's URL, "" when none shows. The hero <img> gets it from CD.fillHero() in <body>;
 *  the download starts now, from <head> */
export const heroArt = pickHeroArt();

if (heroArt) {
  const link = doc.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.href = heroArt;
  link.setAttribute("fetchpriority", "high");
  doc.head.append(link);
}

function pickHeroArt(): string {
  if (isRedirecting || embeddedView || prefs.noart) {
    return "";
  }
  return otherGameRoot ? __IMG__[`art-${game}`] : __IMG__.hero;
}
