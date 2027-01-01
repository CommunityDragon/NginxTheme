// Legends of Runeterra: cards, The Path of Champions, and everything players collect.
import { hasModels, modelPageUrl } from "../../../../lib/models-url.ts";
import { cardsLocale, cardsPageUrl, hasCards } from "../../../../lib/runeterra.ts";
import type { GameFacts } from "./facts.ts";

const PICTURE = { "": "picture" };
const ICON = { "": "icon" };

export const RUNETERRA: GameFacts = {
  prefix: "lor/",
  shelves: 6,
  kinds: {
    card: {
      from: [{ names: "card" }],
      whole: { file: "cards" },
      files: { art: "picture" },
      page: "card",
    },
    champion: {
      from: [{ names: "champion" }],
      isByName: true,
      files: { "splash-art": "picture", background: "background" },
      page: "champion",
    },
    relic: { from: [{ names: "relic" }], files: ICON, page: "relic", isSmall: true },
    power: { from: [{ names: "power" }], files: ICON, page: "power", isSmall: true },
    item: { from: [{ names: "item" }], files: ICON, page: "item", isSmall: true },
    adventure: { from: [{ names: "adventure" }], files: PICTURE, page: "adventure" },
    guardian: {
      from: [{ names: "guardian" }],
      files: { portrait: "portrait", "": "picture", background: "background" },
      page: "guardian",
    },
    board: {
      from: [{ names: "board" }],
      files: { background: "background", "": "picture" },
      page: "board",
    },
    cardback: { from: [{ names: "cardback" }], files: PICTURE, page: "cardback" },
    emote: { from: [{ names: "emote" }], files: PICTURE, page: "emote" },
    icon: {
      from: [{ names: "icon" }],
      files: PICTURE,
      look: "is-square",
      page: "icon",
      isSmall: true,
    },
    region: { from: [{ file: "regions" }], files: { "": "icon", grey: "greyIcon" }, isSmall: true },
    set: { from: [{ file: "sets" }], files: ICON, look: "is-sign", isSmall: true },
    keyword: { from: [{ names: "keyword" }], files: ICON, look: "is-sign", isSmall: true },
    rune: { from: [{ names: "rune" }], files: ICON, isSmall: true },
    encounter: { from: [{ file: "encounters" }] },
  },
  doors: {},
  locale: cardsLocale,
  hasModels,
  modelUrl: (version, _kind, key) => modelPageUrl(version, key),
  pageUrl: (version, kind, key) =>
    hasCards(version) ? cardsPageUrl(version, kind, key) : undefined,
};
