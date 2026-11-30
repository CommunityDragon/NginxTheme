// What the inline calls in the shell run (CD.setHeroClasses, CD.fillHero, CD.fillSearchLabels,
// CD.fillVersions): the hero, the search labels and the version pills, each filled before the
// content under it is parsed.
import { CD } from "./cd";
import { heroArt } from "./classes";
import { $, doc, escapeHtml, getStored } from "./dom";
import {
  CHANNEL_PATTERN,
  game,
  gameRoot,
  otherGameRoot,
  pageType,
  pathBelowGameRoot,
  pathname,
  segments,
  status,
  versionKey,
  view,
} from "./route";
import { format, t } from "./text";

// hero art position per game (art-<game>): every page under a game root other than the main one's
// (and a coming-soon page, when a game is announced before it is exported)
const HERO_ART_POSITIONS: Record<string, string> = __ART__;
// the search scope as markup: "<root>/<channel>" in a game root, else the first folder
const scopeMarkup = () =>
  segments[0]
    ? `<span class="search-scope-label">${escapeHtml(gameRoot ? `${gameRoot}/${CHANNEL_PATTERN.test(pathBelowGameRoot[0]) ? pathBelowGameRoot[0] : "latest"}` : segments[0])}</span>`
    : "";

/** CD.setHeroClasses: the hero's classes (its height and layout), inline right after <section
 *  class=hero>, so a paint while the document is still streaming has the final hero box */
export const setHeroClasses = () => {
  const hero = $("hero");
  hero.classList.toggle("home", pageType !== "dir");
  if (pageType === "nf") hero.classList.add("soon");
  if (pageType === "nf") hero.classList.add("is-not-found");
  if (otherGameRoot) {
    hero.classList.add("gart");
    hero.style.setProperty("--ap", HERO_ART_POSITIONS[game]);
  }
};

/** CD.fillHero: the hero's art, heading and blurb, inline right after </section class=hero>.
 *  Until it adds .is-ready the hero's content stays hidden (main.css): a paint mid-stream never
 *  shows the shell's text */
export const fillHero = () => {
  const hero = $("hero");
  try {
    // .ok shows the art (main.css fades it in): on load, or at once when it is already decoded
    if (heroArt) {
      const image = $("heroImg") as HTMLImageElement;
      const showArt = () => image.classList.add("ok");
      image.onload = showArt;
      image.src = heroArt;
      if (image.complete && image.naturalWidth) showArt();
    }
    const heading = $("heroH1");
    if (pageType === "game") {
      heading.textContent = t(`games.${game}`, heading.dataset[game] || "");
    }
    const blurb = $("heroP");
    const blurbKey = pageType === "home" ? "hub" : pageType === "game" ? game : "";
    blurb.textContent = blurbKey ? t(`hero.${blurbKey}`, blurb.dataset[blurbKey] || "") : "";
    if (pageType === "nf" && status !== 404) {
      // the 500's notice (parts/err.html)
      const errorTexts = $("erracts").dataset;
      heading.textContent = t("err.title", errorTexts.title || "");
      blurb.textContent = t("err.text", errorTexts.text || "");
    } else if (pageType === "nf") {
      const notFoundTexts = $("nfacts").dataset;
      heading.textContent = t("nf.title", notFoundTexts.title || "");
      blurb.textContent = t("nf.text", notFoundTexts.text || "");
      // the address (parent folder kept, the rest marked) and the search button's label are final
      // at first paint; the nf extension only moves the mark once its HEAD probe finds a closer
      // folder.
      // A narrow box folds it after a "/" (the <wbr>s), not inside a folder's name
      const keptCount = Math.max(segments.length - 1, 0);
      const withBreaks = (text: string) => escapeHtml(text).replace(/\//g, "/<wbr>");
      const keptPart = doc.createElement("span");
      keptPart.className = "ok";
      keptPart.innerHTML = withBreaks(
        `/${segments.slice(0, keptCount).join("/")}${keptCount ? "/" : ""}`,
      );
      const markedPart = doc.createElement("mark");
      markedPart.innerHTML = withBreaks(
        segments.slice(keptCount).join("/") +
          (pathname.endsWith("/") && segments.length ? "/" : ""),
      );
      $("nfPath").replaceChildren(keptPart, markedPart);
      $("nfQ").textContent = segments.length
        ? format(t("nf.search", "Search for {name}"), { name: segments[keptCount] })
        : t("search.label", "Search");
    }
    // tool views: title from tools.<view>, blurb from views.<view>; English in data-v<view>
    const viewTitle = view && heading.dataset[`v${view}`];
    if (viewTitle) {
      heading.textContent = t(`tools.${view}`, viewTitle);
      blurb.textContent = t(`views.${view}`, blurb.dataset[`v${view}`] || "");
    }
    CD.fillSearchLabels();
  } finally {
    hero.classList.add("is-ready");
  }
};

/** CD.fillSearchLabels: the search controls' labels (hero and nav) */
export const fillSearchLabels = () => {
  const heroSearch = $("heroQ");
  const miniSearch = $("miniQ");
  // outside a patch search looks in the home channel, LoL's latest: say that, not "every game"
  const homeLabel = escapeHtml(t("search.game", "Search LoL files, e.g. ahri.bin"));
  const scopedLabel = segments[0]
    ? format(escapeHtml(t("search.in", "Search in {scope}")), { scope: scopeMarkup() })
    : homeLabel;
  if (heroSearch)
    heroSearch.innerHTML =
      pageType === "home" || (pageType === "game" && !otherGameRoot && !pathBelowGameRoot[0])
        ? homeLabel
        : scopedLabel;
  if (miniSearch)
    miniSearch.innerHTML =
      pageType === "home" ? escapeHtml(t("search.label", "Search")) : scopedLabel;
  // the shortcut hint: the Command key on Apple keyboards, else Ctrl in this language (Strg K)
  const shortcut = /Mac|iP/.test(navigator.platform) ? "⌘K" : t("search.ctrlK", "Ctrl K");
  doc.querySelectorAll(".shortcut-hint").forEach((hint) => {
    hint.textContent = shortcut;
  });
};

/** CD.fillVersions: fills [data-ver] from the cache core refreshes: a channel of this page's game
 *  ("latest", "pbe") or a full key ("tft/latest"). Inline after blocks that use it. */
export const fillVersions = () => {
  const cachedVersions = JSON.parse(getStored("cd.ver") || "{}") as Record<string, string>;
  // a channel pill's value that arrives after first paint (a first visit's fetch) is marked to fade
  // in
  const isLate = doc.readyState !== "loading";
  doc.querySelectorAll<HTMLElement>("[data-ver]").forEach((pill) => {
    const key = pill.dataset.ver as string;
    const version = cachedVersions[key.includes("/") ? key : versionKey(key)] || "";
    if (isLate && version && !pill.textContent && pill.classList.contains("v"))
      pill.classList.add("in");
    pill.textContent = version;
  });
  doc.querySelector(`[data-ch="${pathBelowGameRoot[0]}"]`)?.classList.add("on");
};
