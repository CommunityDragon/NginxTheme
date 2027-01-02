// Per-page search metadata. nginx sends the same <head> for every folder (pages/_layout.html: the
// site-wide title, description and link preview, which is all a link unfurler sees, since none
// run JS). Search engines render the page, so this fills in what makes each URL its own: title,
// description, canonical URL, robots and a BreadcrumbList.
// Title and description follow the UI language: each is one whole-sentence seo.* template (phrase /
// phrasePlural below, English inline, the same text as en.json; game names, folders, PBE and patch
// numbers go into placeholders). Crawlers render in English, and the English templates give exactly
// the text this always wrote (counts unformatted, "5157 files and folders"), so their copy does not
// change. seo.* ships in the lazy dictionary, so both are set again once that is merged. Home and
// the status pages carry their own static English head (pages/index.html, _404.html, _500.html);
// other languages get their title and description from here. A page of an extension comes up over the
// one that is there (tear.ts): the head is then about that, and goes back when it closes.
// game id -> English name, from the game extensions (tooling/extensions/games.ts)

import GAME_NAMES from "virtual:cd-games-names";
import { onEvent, SUBJECT_EVENT } from "../lib/events";
import type { PageParts } from "../lib/route-address";
import { isPageView, viewPath } from "../lib/view-root.ts";
import { loadLazyDictionary } from "./ext/lazy-dict";
import type { Route } from "./route";
import { breadcrumbs } from "./seo-breadcrumbs";
import {
  GAME_VIEW_DESCRIPTIONS,
  GAME_VIEW_TITLES,
  ORIGINS,
  SITE_NAME,
  SUBJECT_DESCRIPTIONS,
  SUBJECT_PAGES,
  TOOL_VIEWS,
  VIEW_DESCRIPTIONS,
  VIEW_TITLES,
} from "./seo-tables";

/** what a folder's title, description and canonical URL are made from */
interface Page {
  CD: CDGlobal;
  /** the id of its game, "" outside one */
  game: string;
  /** the decoded parts of its folder */
  segments: string[];
  /** the game's English name, "" outside a game */
  gameName: string;
  /** inside a game: "latest", "pbe" or a patch number; "" at the game's root */
  channel: string;
  /** the canonical folder, without the edition prefix */
  pathname: string;
  /** the channel as the menus label it: PBE in capitals, patch numbers as is */
  channelLabel: string;
  /** the folder's path with a trailing slash, "" at the root */
  folder: string;
  view: string;
  /** the file the BIN viewer shows */
  bin: string | null;
}

/** the browser chrome's color for each in-page theme */
const THEME_COLOR = { dark: "#000", light: "#f3f3f3" };

/** counts what the head was about, so that a text that comes late is not for the page before */
let turn = 0;
/** the page of an extension that is open */
let open: Page | undefined;
/** what the page came with */
const robots = document.head.querySelector<HTMLMetaElement>("meta[name=robots]")?.content ?? "";

/** sets the title, description, canonical URL, robots and breadcrumbs of this page, or of the page of an extension
 *  that is over it, whose view has this `address` (and keeps theme-color in step with the theme) */
export function seo(CD: CDGlobal, route: Route, address?: PageParts) {
  if (turn === 0) {
    followThemeColor();
    onEvent(SUBJECT_EVENT, () => open && describeView(open));
  }
  turn += 1;
  open = undefined;
  setMeta("robots", robots);

  const page = readPage(CD, route, address);
  if (VIEW_TITLES[page.view]) {
    open = page;
    describeView(page);
    breadcrumbs(document.head, page.segments, page.gameName, page.pathname);
    return;
  }
  const pageType = CD.pageType;
  if (pageType === "home" || pageType === "nf") {
    const isHeadOfOther = turn > 1;
    if (CD.lang !== "en" || isHeadOfOther) {
      titleStaticPage(CD, pageType);
    }
    if (isHeadOfOther) {
      setCanonical(page);
    }
    return;
  }
  if (pageType === "game") {
    titleGame(page);
  } else {
    titleFolder(page);
  }
  setCanonical(page);
  // inside numbered patches every folder repeats latest's tree: crawl them, index latest/pbe
  if (/^\d/.test(page.channel) && page.folder) {
    setMeta("robots", "noindex,follow");
  }
  breadcrumbs(document.head, page.segments, page.gameName, page.pathname);
}

function describeView(page: Page) {
  titleView(page);
  setCanonical(page);
}

// browser chrome follows the in-page theme, which can differ from the system one
function followThemeColor() {
  const html = document.documentElement;
  const syncThemeColor = () => {
    const color = html.classList.contains("dark") ? THEME_COLOR.dark : THEME_COLOR.light;
    for (const tag of document.head.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")) {
      tag.content = color;
    }
  };
  syncThemeColor();
  new MutationObserver(syncThemeColor).observe(html, { attributeFilter: ["class"] });
}

/** home and the status pages, in a language other than their static head's English */
function titleStaticPage(CD: CDGlobal, pageType: "home" | "nf") {
  setTitle(CD, () => {
    if (pageType === "home") {
      return [SITE_NAME, CD.t("seo.home", "League of Legends, TFT, VALORANT, 2XKO and LoR files")];
    }
    return [CD.status === 404 ? CD.t("seo.nf", "Not found") : CD.t("seo.err", "Server error")];
  });
  // the static head's description (pages/_layout.html), for both pages
  setDescription(CD, () =>
    CD.t(
      "seo.dHome",
      "Every file from every patch of League of Legends, Teamfight Tactics, VALORANT, 2XKO and Legends of Runeterra, unpacked from the game clients, converted to open formats and linkable.",
    ),
  );
}

function readPage(CD: CDGlobal, route: Route, address?: PageParts): Page {
  const segments = route.folder.split("/").filter(Boolean).map(decodeURIComponent);
  const game = CD.gameRoot && segments[0] ? segments[0] : "";
  const channel = route.patch ? segments[1] || "latest" : "";
  const view = route.view;

  let folder = "";
  if (route.patch) {
    folder = route.prefix;
  } else if (segments.length > 0) {
    folder = `${segments.join("/")}/`;
  }

  return {
    CD,
    game,
    segments,
    pathname: isPageView(view) ? viewPath(route.folder) : route.folder,
    gameName: GAME_NAMES[game] || game.toUpperCase(),
    channel,
    channelLabel: channel === "pbe" ? "PBE" : channel,
    folder,
    view,
    bin: view === "bin" ? new URLSearchParams(address?.search).get("bin") : "",
  };
}

// Titles name the page, not the path: "ahri - League of Legends - CommunityDragon". The folder
// path is in the description and the breadcrumbs. latest is the default channel, so only PBE and
// past patches are marked: "ahri (PBE)", "ahri (14.10)".

/** a page of an extension: the file or the champion, the view's name and the game */
function titleView(page: Page) {
  const { CD, view, bin } = page;
  const secondPage = SUBJECT_PAGES[`${view}.${CD.subject?.page}`];
  const [titleKey, englishTitle] =
    secondPage?.title ?? GAME_VIEW_TITLES[`${page.game}/${view}`] ?? VIEW_TITLES[view];
  setTitle(CD, () => [
    bin?.split("/").pop() || CD.subject?.name || "",
    CD.t(titleKey, englishTitle),
    TOOL_VIEWS.has(view) && !CD.subject ? "" : translatedGame(page),
  ]);

  setDescription(CD, () => {
    // a file in the BIN viewer: its name and game, then seo.v.bin's sentence (one key)
    if (bin) {
      return phrase(
        CD,
        "seo.dBin",
        "{file} in {game}. Read League's .bin property files in the browser and jump to the assets they use.",
        { file: bin, game: gameAndChannel(page) },
      );
    }
    if (CD.subject) {
      const main = `seo.s.${view}`;
      const [key, english] = secondPage?.description ?? [main, SUBJECT_DESCRIPTIONS[main]];
      return phrase(CD, key, english, { name: CD.subject.name, g: translatedGame(page) });
    }
    const ofGame = GAME_VIEW_DESCRIPTIONS[`${page.game}/${view}`];
    if (ofGame) {
      return CD.t(...ofGame);
    }
    return CD.t(`seo.v.${view}`, VIEW_DESCRIPTIONS[`seo.v.${view}`]);
  });
}

/** a game's root or one of its channels */
function titleGame(page: Page) {
  const { CD, channel } = page;
  setTitle(CD, () => gameTitle(page));
  setDescription(CD, () => {
    if (channel) {
      return phrase(
        CD,
        "seo.dGame",
        "Every file in {game}, unpacked from the game client, converted to open formats and linkable.",
        { game: gameAndChannel(page) },
      );
    }
    return phrase(
      CD,
      "seo.dRoot",
      "Every {g} file from every patch, unpacked from the game client, converted to open formats and linkable. Browse latest, PBE or any past patch.",
      { g: translatedGame(page) },
    );
  });
}

/** The channel as the menus label it: latest is "Live", PBE and patch numbers as is. A language
 *  without seo.gameLive (before the lazy merge, or not translated yet) keeps the menus' translated
 *  games.live as a title part of its own, never the English template. */
function gameTitle(page: Page): string[] {
  const { CD, channel } = page;
  const game = translatedGame(page);
  if (channel === "latest") {
    if (CD.dictionary && !CD.dictionary["seo.gameLive"]) {
      return [game, CD.t("games.live", "Live")];
    }
    return [phrase(CD, "seo.gameLive", "{g} Live", { g: game })];
  }
  if (channel) {
    return [phrase(CD, "seo.gameCh", "{g} {ch}", { g: game, ch: page.channelLabel })];
  }
  return [game];
}

/** a folder: its name, marked with the channel unless latest, and the game */
function titleFolder(page: Page) {
  const { CD, channel } = page;
  const lastFolder = page.folder.split("/").filter(Boolean).pop() || "";
  setTitle(CD, () => {
    if (channel && channel !== "latest") {
      return [
        phrase(CD, "seo.dirCh", "{dir} ({ch})", { dir: lastFolder, ch: page.channelLabel }),
        translatedGame(page),
      ];
    }
    return [lastFolder, translatedGame(page)];
  });
  setDescription(CD, () => folderDescription(page));
}

/** inside a game: "game/ in League of Legends (latest): 659 files and folders, …"; outside one
 *  the same without the game */
function folderDescription(page: Page): string {
  const { CD } = page;
  const count = CD.rowCount;
  const values = { dir: page.folder, game: gameAndChannel(page) };

  if (page.gameName) {
    if (count > 0) {
      return phrasePlural(CD, {
        key: "seo.dDir",
        count,
        one: "{dir} in {game}: {n} file or folder, unpacked from the game client, converted to open formats and linkable.",
        other:
          "{dir} in {game}: {n} files and folders, unpacked from the game client, converted to open formats and linkable.",
        values,
      });
    }
    return phrase(
      CD,
      "seo.dDir0",
      "{dir} in {game}: unpacked from the game client, converted to open formats and linkable.",
      values,
    );
  }

  if (count > 0) {
    return phrasePlural(CD, {
      key: "seo.dPath",
      count,
      one: "{dir}: {n} file or folder, unpacked from the game client, converted to open formats and linkable.",
      other:
        "{dir}: {n} files and folders, unpacked from the game client, converted to open formats and linkable.",
      values,
    });
  }
  return phrase(
    CD,
    "seo.dPath0",
    "{dir}: unpacked from the game client, converted to open formats and linkable.",
    values,
  );
}

/** One URL per page: sort links (?C=N&O=A), ?view=grid|list and the #f= file selection are
 *  display state, not pages. */
function setCanonical(page: Page) {
  const { CD, bin } = page;
  const canonicalUrl = new URL(page.pathname, ORIGINS[CD.edition]);
  if (bin) {
    canonicalUrl.searchParams.set("bin", bin);
  } else if (page === open) {
    canonicalUrl.searchParams.set("view", page.view);
    for (const [name, value] of Object.entries(CD.subject?.params ?? {})) {
      canonicalUrl.searchParams.set(name, value);
    }
  }
  let canonical = document.head.querySelector<HTMLLinkElement>("link[rel=canonical]");
  if (!canonical) {
    canonical = document.head.appendChild(document.createElement("link"));
    canonical.rel = "canonical";
  }
  canonical.href = canonicalUrl.href;
  setAlternates(page.pathname + canonicalUrl.search);
}

/** the same page in the other edition: the global one speaks the visitor's language */
function setAlternates(path: string) {
  for (const link of document.head.querySelectorAll("link[rel=alternate][hreflang]")) {
    link.remove();
  }
  const globalUrl = ORIGINS.global + path;
  const alternates = {
    "x-default": globalUrl,
    en: globalUrl,
    "zh-CN": ORIGINS.cn + path,
  };
  for (const [hreflang, href] of Object.entries(alternates)) {
    const link = document.createElement("link");
    link.rel = "alternate";
    link.hreflang = hreflang;
    link.href = href;
    document.head.append(link);
  }
}

/** the game in the UI language, "" outside a game; a view can show another one than its folder is of */
function translatedGame(page: Page): string {
  const { CD } = page;
  const { game } = CD.subject ?? {};
  if (game) {
    return CD.t(`games.${game}`, GAME_NAMES[game]);
  }
  return page.game ? CD.t(`games.${page.game}`, page.gameName) : "";
}

/** the game and its channel, for descriptions: "League of Legends (patch 14.10)" */
function gameAndChannel(page: Page): string {
  const { CD, channel } = page;
  const values = { g: translatedGame(page), v: channel };
  if (channel === "pbe") {
    return phrase(CD, "seo.inPbe", "{g} (PBE)", values);
  }
  if (channel === "latest") {
    return phrase(CD, "seo.inLatest", "{g} (latest)", values);
  }
  if (channel) {
    return phrase(CD, "seo.inPatch", "{g} (patch {v})", values);
  }
  return values.g;
}

/** tab title "a - b - CommunityDragon" from parts in the UI language (home puts the site name
 *  first) */
function setTitle(CD: CDGlobal, parts: () => string[]) {
  nowAndOnMerge(CD, () => {
    const titleParts = parts();
    const withSiteName = titleParts[0] === SITE_NAME ? titleParts : [...titleParts, SITE_NAME];
    document.title = withSiteName.filter(Boolean).join(" - ");
  });
}

function setDescription(CD: CDGlobal, getText: () => string) {
  nowAndOnMerge(CD, () => setMeta("description", getText()));
}

/** runs now, and again once the lazy dictionary (seo.*) is merged */
function nowAndOnMerge(CD: CDGlobal, apply: () => void) {
  const mine = turn;
  apply();
  loadLazyDictionary(CD)?.then(() => mine === turn && apply());
}

function setMeta(name: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[name=${name}]`);
  if (!tag) {
    tag = document.head.appendChild(document.createElement("meta"));
    tag.name = name;
  }
  tag.content = content;
}

/** a whole-sentence template with its placeholders filled */
function phrase(CD: CDGlobal, key: string, english: string, values: Record<string, string>) {
  return CD.format(CD.t(key, english), values);
}

interface PluralPhrase {
  key: string;
  count: number;
  /** the English for one and for any other count */
  one: string;
  other: string;
  values: Record<string, string>;
}

/** CD.tn with more placeholders than {n}; English writes the count as is (see the top) */
function phrasePlural(CD: CDGlobal, { key, count, one, other, values }: PluralPhrase) {
  const dictionary = CD.dictionary || {};
  const pluralRule = new Intl.PluralRules(CD.lang).select(count);
  const template =
    dictionary[`${key}.${pluralRule}`] || dictionary[`${key}.other`] || (count === 1 ? one : other);
  return CD.format(template, {
    ...values,
    n: CD.lang === "en" ? count : count.toLocaleString(CD.lang),
  });
}
