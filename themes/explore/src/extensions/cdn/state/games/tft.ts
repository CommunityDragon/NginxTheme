// Teamfight Tactics: the champions, traits, items and augments of a set, and what players collect.
import { hasModels, modelPageUrl } from "../../../../lib/models-url.ts";
import {
  type CollectionWord,
  collectionPageUrl,
  hasCollection,
} from "../../../../lib/tft-collection.ts";
import { hasSet, setLocale, setPageUrl } from "../../../../lib/tft-set.ts";
import type { GameFacts, KindFacts } from "./facts.ts";

/** a legend, an arena and the like: a large picture and a small one */
const collected = (kind: CollectionWord): KindFacts => ({
  from: [{ collectibles: kind }],
  files: { "": "picture", icon: "icon" },
  look: "is-square",
  page: kind,
});

const COLLECTED: Record<CollectionWord, KindFacts> = {
  legend: {
    ...collected("legend"),
    files: { "": "picture", icon: "icon", circle: "circleIcon" },
  },
  arena: collected("arena"),
  boom: collected("boom"),
  portal: collected("portal"),
  emote: { ...collected("emote"), isSmall: true },
  icon: { ...collected("icon"), isSmall: true },
};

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
    ...COLLECTED,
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
  pageUrl(version, kind, key) {
    if (kind in COLLECTED) {
      return hasCollection(version)
        ? collectionPageUrl(version, kind as CollectionWord, key)
        : undefined;
    }
    return hasSet(version) ? setPageUrl(version, kind, key) : undefined;
  },
};
