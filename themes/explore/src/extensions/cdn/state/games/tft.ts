// Teamfight Tactics: the champions, traits, items and augments of a set.
import { hasModels, modelPageUrl } from "../../../../lib/models-url.ts";
import { hasSet, setLocale, setPageUrl } from "../../../../lib/tft-set.ts";
import type { GameFacts } from "./facts.ts";

export const TACTICS: GameFacts = {
  prefix: "tft/",
  shelves: 4,
  kinds: {
    champion: {
      from: [{ names: "champion" }],
      isByName: true,
      files: {
        "splash-art": "splash",
        square: "portrait",
        tile: "icon",
        "ability-icon": "ability.icon",
      },
      look: "is-square",
      page: "champion",
    },
    trait: {
      from: [{ names: "trait" }],
      files: { "": "icon" },
      look: "is-sign",
      page: "trait",
      isSmall: true,
    },
    item: {
      from: [{ names: "item" }],
      files: { "": "icon" },
      look: "is-square",
      page: "item",
      isSmall: true,
    },
    augment: {
      from: [{ names: "augment" }],
      files: { "": "icon" },
      look: "is-sign",
      page: "augment",
      isSmall: true,
    },
  },
  doors: {
    ability: {
      from: { names: "ability" },
      to: (key) => ({ kind: "champion", key, link: "ability-icon" }),
    },
  },
  locale: setLocale,
  hasModels,
  modelUrl: (version, _kind, key) => modelPageUrl(version, key),
  pageUrl: (version, kind, key) => (hasSet(version) ? setPageUrl(version, kind, key) : undefined),
};
