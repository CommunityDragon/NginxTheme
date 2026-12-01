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
// other languages get their title and description from here.
// game id -> English name, from the game extensions (tooling/extensions/games.ts)
import GAME_NAMES from "virtual:cd-games-names";
import { loadLazyDictionary } from "./ext/lazy-dict";
import type { Route } from "./route";
import { breadcrumbs } from "./seo-breadcrumbs";
import { ORIGIN, SITE_NAME, TOOL_VIEWS, VIEW_DESCRIPTIONS, VIEW_TITLES } from "./seo-tables";

/** sets this page's title, description, canonical URL, robots and breadcrumbs (and keeps
 *  theme-color in step with the theme) */
export function seo(CD: CDGlobal, route: Route) {
  const doc = document;
  const html = doc.documentElement;
  const head = doc.head;
  const setMeta = (name: string, content: string) => {
    let tag = head.querySelector<HTMLMetaElement>(`meta[name=${name}]`);
    if (!tag) {
      tag = head.appendChild(doc.createElement("meta"));
      tag.name = name;
    }
    tag.content = content;
  };

  // browser chrome follows the in-page theme, which can differ from the system one
  const syncThemeColor = () => {
    const color = html.classList.contains("dark") ? "#000" : "#f3f3f3";
    for (const tag of head.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]"))
      tag.content = color;
  };
  syncThemeColor();
  new MutationObserver(syncThemeColor).observe(html, { attributeFilter: ["class"] });

  const pageType = CD.pageType;
  const isEnglish = CD.lang === "en";
  /** a whole-sentence template with its placeholders filled */
  const phrase = (key: string, english: string, values: Record<string, string>) =>
    CD.format(CD.t(key, english), values);
  const pluralRules = new Intl.PluralRules(CD.lang);
  /** CD.tn with more placeholders than {n}; English writes the count as is (see the top) */
  const phrasePlural = (
    key: string,
    count: number,
    one: string,
    other: string,
    values: Record<string, string>,
  ) => {
    const dictionary = CD.dictionary || {};
    return CD.format(
      dictionary[`${key}.${pluralRules.select(count)}`] ||
        dictionary[`${key}.other`] ||
        (count === 1 ? one : other),
      {
        ...values,
        n: isEnglish ? count : count.toLocaleString(CD.lang),
      },
    );
  };
  /** run now, and again once the lazy dictionary (seo.*) is merged */
  const nowAndOnMerge = (apply: () => void) => {
    apply();
    loadLazyDictionary(CD)?.then(apply);
  };
  // tab title "a - b - CommunityDragon" from parts in the UI language (home puts the site name
  // first)
  const setTitle = (parts: () => string[]) =>
    nowAndOnMerge(() => {
      const titleParts = parts();
      doc.title = (titleParts[0] === SITE_NAME ? titleParts : [...titleParts, SITE_NAME])
        .filter(Boolean)
        .join(" - ");
    });
  const setDescription = (getText: () => string) =>
    nowAndOnMerge(() => setMeta("description", getText()));

  if (pageType === "home" || pageType === "nf") {
    if (!isEnglish) {
      setTitle(() =>
        pageType === "nf"
          ? [CD.status === 404 ? CD.t("seo.nf", "Not found") : CD.t("seo.err", "Server error")]
          : [SITE_NAME, CD.t("seo.home", "League of Legends, TFT, VALORANT, 2XKO and LoR files")],
      );
      // the static head's description (pages/_layout.html), for both pages
      setDescription(() =>
        CD.t(
          "seo.dHome",
          "Every file from every patch of League of Legends, Teamfight Tactics, VALORANT, 2XKO and Legends of Runeterra, unpacked from the game clients, converted to open formats and linkable.",
        ),
      );
    }
    return;
  }

  const segments = CD.segments;
  const gameName = GAME_NAMES[CD.gameRoot] || CD.gameRoot.toUpperCase();
  const translatedGame = () => (CD.gameRoot ? CD.t(`games.${CD.gameRoot}`, gameName) : "");
  const channel = route.patch ? segments[1] : "";
  // the channel as the menus label it: PBE in capitals, patch numbers as is
  const channelLabel = channel === "pbe" ? "PBE" : channel;
  // the game and its channel, for descriptions: "League of Legends (patch 14.10)"
  const gameAndChannel = () => {
    const values = { g: translatedGame(), v: channel };
    return channel === "pbe"
      ? phrase("seo.inPbe", "{g} (PBE)", values)
      : channel === "latest"
        ? phrase("seo.inLatest", "{g} (latest)", values)
        : channel
          ? phrase("seo.inPatch", "{g} (patch {v})", values)
          : values.g;
  };
  const folder = route.patch ? route.prefix : segments.length ? `${segments.join("/")}/` : "";
  const view = route.view;
  const bin = view === "bin" ? new URLSearchParams(location.search).get("bin") : "";
  const viewTitle = VIEW_TITLES[view];
  // Titles name the page, not the path: "ahri - League of Legends - CommunityDragon". The
  // folder path is in the description and the breadcrumbs. latest is the default channel, so
  // only PBE and past patches are marked: "ahri (PBE)", "ahri (14.10)".
  if (viewTitle) {
    setTitle(() => [
      bin?.split("/").pop() || "",
      CD.t(viewTitle[0], viewTitle[1]),
      TOOL_VIEWS.has(view) ? "" : translatedGame(),
    ]);
    // a file in the BIN viewer: its name and game, then seo.v.bin's sentence (one key)
    setDescription(() =>
      bin
        ? phrase(
            "seo.dBin",
            "{file} in {game}. Read League's .bin property files in the browser and jump to the assets they use.",
            { file: bin, game: gameAndChannel() },
          )
        : CD.t(`seo.v.${view}`, VIEW_DESCRIPTIONS[`seo.v.${view}`]),
    );
  } else if (pageType === "game") {
    // the channel as the menus label it: latest is "Live", PBE and patch numbers as is. A
    // language without seo.gameLive (before the lazy merge, or not translated yet) keeps the
    // menus' translated games.live as a title part of its own, never the English template
    setTitle(() =>
      channel === "latest"
        ? CD.dictionary && !CD.dictionary["seo.gameLive"]
          ? [translatedGame(), CD.t("games.live", "Live")]
          : [phrase("seo.gameLive", "{g} Live", { g: translatedGame() })]
        : [
            channel
              ? phrase("seo.gameCh", "{g} {ch}", { g: translatedGame(), ch: channelLabel })
              : translatedGame(),
          ],
    );
    setDescription(() =>
      channel
        ? phrase(
            "seo.dGame",
            "Every file in {game}, unpacked from the game client, converted to open formats and linkable.",
            { game: gameAndChannel() },
          )
        : phrase(
            "seo.dRoot",
            "Every {g} file from every patch, unpacked from the game client, converted to open formats and linkable. Browse latest, PBE or any past patch.",
            { g: translatedGame() },
          ),
    );
  } else {
    const lastFolder = folder.split("/").filter(Boolean).pop() || "";
    setTitle(() => [
      channel && channel !== "latest"
        ? phrase("seo.dirCh", "{dir} ({ch})", { dir: lastFolder, ch: channelLabel })
        : lastFolder,
      translatedGame(),
    ]);
    // inside a game: "game/ in League of Legends (latest): 659 files and folders, …"
    setDescription(() => {
      const count = CD.rowCount;
      const values = { dir: folder, game: gameAndChannel() };
      return gameName
        ? count > 0
          ? phrasePlural(
              "seo.dDir",
              count,
              "{dir} in {game}: {n} file or folder, unpacked from the game client, converted to open formats and linkable.",
              "{dir} in {game}: {n} files and folders, unpacked from the game client, converted to open formats and linkable.",
              values,
            )
          : phrase(
              "seo.dDir0",
              "{dir} in {game}: unpacked from the game client, converted to open formats and linkable.",
              values,
            )
        : count > 0
          ? phrasePlural(
              "seo.dPath",
              count,
              "{dir}: {n} file or folder, unpacked from the game client, converted to open formats and linkable.",
              "{dir}: {n} files and folders, unpacked from the game client, converted to open formats and linkable.",
              values,
            )
          : phrase(
              "seo.dPath0",
              "{dir}: unpacked from the game client, converted to open formats and linkable.",
              values,
            );
    });
  }

  // one URL per page: sort links (?C=N&O=A), ?view=grid|list and the #f= file selection are
  // display state, not pages
  const canonicalUrl = new URL(location.pathname, ORIGIN);
  if (bin) canonicalUrl.searchParams.set("bin", bin);
  // a path view (champions/, cdragon/tft/...) is the folder's own page: ?view= only when it is in
  // the URL
  else if (CD.view && new URLSearchParams(location.search).get("view") === CD.view)
    canonicalUrl.searchParams.set("view", CD.view);
  let canonical = head.querySelector<HTMLLinkElement>("link[rel=canonical]");
  if (!canonical) {
    canonical = head.appendChild(doc.createElement("link"));
    canonical.rel = "canonical";
  }
  canonical.href = canonicalUrl.href;

  // inside numbered patches every folder repeats latest's tree: crawl them, index latest/pbe
  if (/^\d/.test(channel) && folder) setMeta("robots", "noindex,follow");

  breadcrumbs(head, segments, gameName);
}
