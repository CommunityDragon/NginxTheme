// What the inline calls in the shell run (CD.setHeroClasses, CD.fillHero, CD.fillSearchLabels,
// CD.fillVersions): the hero, the search labels and the version pills, each filled before the
// content under it is parsed.

import { isPageView } from "../lib/view-root.ts";
import { heroArt } from "./classes";
import { $, doc, escapeHtml, getStored } from "./dom";
import { base, pathname } from "./edition";
import {
  CHANNEL_PATTERN,
  game,
  gameRoot,
  otherGameRoot,
  pageType,
  pathBelowGameRoot,
  segments,
  status,
  versionKey,
  view,
} from "./route";
import { format, t } from "./text";

// hero art position per game (art-<game>): every page under a game root other than the main one's
// (and a coming-soon page, when a game is announced before it is exported)
const HERO_ART_POSITIONS: Record<string, string> = __ART__;
const HTTP_NOT_FOUND = 404;

/** CD.setHeroClasses: the hero's classes (its height and layout), inline right after <section
 *  class=hero>, so a paint while the document is still streaming has the final hero box */
export function setHeroClasses() {
  const hero = $("hero");
  hero.classList.toggle("home", pageType !== "dir");
  if (pageType === "nf") {
    hero.classList.add("soon", "is-not-found");
  }
  if (otherGameRoot) {
    hero.classList.add("gart");
    hero.style.setProperty("--ap", HERO_ART_POSITIONS[game]);
  }
}

/** CD.fillHero: the hero's art, heading and blurb (and where the nav's Tools leads), inline right after </section class=hero>.
 *  Until it adds .is-ready the hero's content stays hidden (main.css): a paint mid-stream never
 *  shows the shell's text */
export function fillHero() {
  const hero = $("hero");
  try {
    linkTools();
    showArt();
    const heading = $("heroH1");
    const blurb = $("heroP");
    fillPageHeading(heading, blurb);
    if (pageType === "nf" && status !== HTTP_NOT_FOUND) {
      fillErrorNotice(heading, blurb);
    } else if (pageType === "nf") {
      fillNotFound(heading, blurb);
    }
    fillViewHeading(heading, blurb);
    fillSearchLabels();
  } finally {
    hero.classList.add("is-ready");
  }
}

/** the nav's Tools button, where nothing opens the sheet: the home page of the page's own game */
function linkTools() {
  if (otherGameRoot) {
    ($("toolsBtn") as HTMLAnchorElement).href = `${base}/${otherGameRoot}/`;
  }
}

/** .ok shows the art (main.css fades it in): on load, or at once when it is already decoded */
function showArt() {
  if (!heroArt) {
    return;
  }
  const image = $("heroImg") as HTMLImageElement;
  const reveal = () => {
    image.classList.add("ok");
  };
  image.onload = reveal;
  image.src = heroArt;
  const isDecoded = image.complete && image.naturalWidth > 0;
  if (isDecoded) {
    reveal();
  }
}

/** a game's name as the heading; the hub's or the game's blurb (no blurb elsewhere) */
function fillPageHeading(heading: HTMLElement, blurb: HTMLElement) {
  if (pageType === "game") {
    heading.textContent = t(`games.${game}`, heading.dataset[game] || "");
  }
  const key = blurbKey();
  blurb.textContent = key ? t(`hero.${key}`, blurb.dataset[key] || "") : "";
}

/** the hero.<key> blurb this page shows, "" for none */
function blurbKey(): string {
  if (pageType === "home") {
    return "hub";
  }
  if (pageType === "game") {
    return game;
  }
  return "";
}

/** the 500's notice (parts/err.html) */
function fillErrorNotice(heading: HTMLElement, blurb: HTMLElement) {
  const errorTexts = $("erracts").dataset;
  heading.textContent = t("err.title", errorTexts.title || "");
  blurb.textContent = t("err.text", errorTexts.text || "");
}

/**
 * The 404's notice. The address (parent folder kept, the rest marked) and the search button's label
 * are final at first paint; the nf extension only moves the mark once its HEAD probe finds a closer
 * folder.
 */
function fillNotFound(heading: HTMLElement, blurb: HTMLElement) {
  const notFoundTexts = $("nfacts").dataset;
  heading.textContent = t("nf.title", notFoundTexts.title || "");
  blurb.textContent = t("nf.text", notFoundTexts.text || "");
  const keptCount = Math.max(segments.length - 1, 0);
  $("nfPath").replaceChildren(keptPath(keptCount), markedPath(keptCount));
  $("nfQ").textContent =
    segments.length > 0
      ? format(t("nf.search", "Search for {name}"), { name: segments[keptCount] })
      : t("search.label", "Search");
}

/** the folders that exist: "/" and every segment but the last */
function keptPath(keptCount: number) {
  const kept = doc.createElement("span");
  kept.className = "ok";
  const trailingSlash = keptCount > 0 ? "/" : "";
  kept.innerHTML = withBreaks(`/${segments.slice(0, keptCount).join("/")}${trailingSlash}`);
  return kept;
}

/** the part that was not found */
function markedPath(keptCount: number) {
  const marked = doc.createElement("mark");
  const hasTrailingSlash = pathname.endsWith("/") && segments.length > 0;
  marked.innerHTML = withBreaks(
    segments.slice(keptCount).join("/") + (hasTrailingSlash ? "/" : ""),
  );
  return marked;
}

/** a narrow box folds the address after a "/" (the <wbr>s), not inside a folder's name */
function withBreaks(text: string) {
  return escapeHtml(text).replace(/\//g, "/<wbr>");
}

/** tool views: title from tools.<view>, blurb from views.<view>; English in data-v<view>. A view of several
 *  games can have a blurb for one of them: views.changes_val */
function fillViewHeading(heading: HTMLElement, blurb: HTMLElement) {
  const viewTitle = view && heading.dataset[`v${view}`];
  if (!viewTitle) {
    return;
  }
  // some have a name or a line of their own in a game: data-vmodels_val
  const ofGame = `${view}_${segments[0]}`;
  const title = heading.dataset[`v${ofGame}`];
  heading.textContent = t(`tools.${title ? ofGame : view}`, title || viewTitle);
  const key = blurb.dataset[`v${ofGame}`] ? ofGame : view;
  blurb.textContent = t(`views.${key}`, blurb.dataset[`v${key}`] || "");
}

/** CD.fillSearchLabels: the search controls' labels (hero and nav) */
export function fillSearchLabels() {
  const heroSearch = $("heroQ");
  const miniSearch = $("miniQ");

  // outside a patch search looks in the home channel, LoL's latest: say that, not "every game"
  const homeLabel = escapeHtml(t("search.game", "Search LoL files, e.g. ahri.bin"));
  const scopedLabel = segments[0] ? searchLabel() : homeLabel;

  if (heroSearch) {
    heroSearch.innerHTML = scopedLabel;
  }
  if (miniSearch) {
    miniSearch.innerHTML =
      pageType === "home" ? escapeHtml(t("search.label", "Search")) : scopedLabel;
  }

  // the shortcut hint: the Command key on Apple keyboards, else Ctrl in this language (Strg K)
  const shortcut = /Mac|iP/.test(navigator.platform) ? "⌘K" : t("search.ctrlK", "Ctrl K");
  doc.querySelectorAll(".shortcut-hint").forEach((hint) => {
    hint.textContent = shortcut;
  });
}

/** Name the game on its home page and live views. In a patch keep the file search scope. */
function searchLabel() {
  const channel = pathBelowGameRoot[0];
  const atRoot =
    gameRoot && (!channel || (isPageView(view) && channel === "latest" && segments.length === 2));
  const gameName = t(`games.${game}`, $("heroH1").dataset[game] || game);
  const folder = gameRoot && CHANNEL_PATTERN.test(channel) ? `${gameRoot}/${channel}` : segments[0];
  const text = atRoot ? t("search.byGame", "Search {scope}") : t("search.in", "Search in {scope}");
  return format(escapeHtml(text), {
    scope: `<span class="search-scope-label">${escapeHtml(atRoot ? gameName : folder)}</span>`,
  });
}

/** CD.fillVersions: fills [data-ver] from the cache core refreshes: a channel of this page's game
 *  ("latest", "pbe") or a full key ("tft/latest"). Inline after blocks that use it. */
export function fillVersions() {
  const cachedVersions = JSON.parse(getStored("cd.ver") || "{}") as Record<string, string>;
  // a channel pill's value that arrives after first paint (a first visit's fetch) is marked to fade
  // in
  const isLate = doc.readyState !== "loading";
  doc.querySelectorAll<HTMLElement>("[data-ver]").forEach((pill) => {
    const key = pill.dataset.ver as string;
    const version = cachedVersions[key.includes("/") ? key : versionKey(key)] || "";
    const isFirstArrival = isLate && version !== "" && !pill.textContent;
    if (isFirstArrival && pill.classList.contains("v")) {
      pill.classList.add("in");
    }
    pill.textContent = version;
  });
  doc.querySelector(`[data-ch="${pathBelowGameRoot[0]}"]`)?.classList.add("on");
}
