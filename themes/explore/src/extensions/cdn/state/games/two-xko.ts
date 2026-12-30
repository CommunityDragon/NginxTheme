// 2XKO: fighters, their skins, and everything players collect.
import { hasModels, mapPageUrl, modelPageUrl } from "../../../../lib/models-url.ts";
import { fightersLocale, fightersPageUrl, hasFighters } from "../../../../lib/two-xko.ts";
import type { GameFacts } from "./facts.ts";

const PICTURE = { "": "picture" };

export const TWO_XKO: GameFacts = {
  prefix: "2xko/",
  shelves: 6,
  kinds: {
    fighter: {
      from: [{ names: "fighter" }],
      isByName: true,
      files: {
        portrait: "portraits.large",
        square: "portraits.small",
        "portrait/wide": "portraits.wide",
        "portrait/screen": "portraits.screen",
        "portrait/talking": "portraits.talking",
        "portrait/grey": "portraits.largeGray",
      },
      own: ["skin", "taunt", "sticker", "card", "avatar"],
      look: "is-square",
      page: "fighter",
    },
    skin: {
      from: [{ names: "skin" }],
      label: "fighterSkin",
      files: PICTURE,
      look: "is-square",
      page: "skin",
    },
    taunt: {
      from: [{ names: "taunt" }],
      files: PICTURE,
      look: "is-sign",
      page: "taunt",
      isSmall: true,
    },
    sticker: {
      from: [{ names: "sticker" }],
      files: { "": "picture", sheet: "sheet" },
      page: "sticker",
    },
    card: {
      from: [{ names: "card" }],
      label: "playerCard",
      files: { "": "picture", icon: "icon", background: "background", foreground: "foreground" },
      page: "card",
    },
    avatar: { from: [{ names: "clothes" }], files: PICTURE, page: "clothes" },
    emote: { from: [{ names: "emote" }], files: PICTURE, look: "is-sign", page: "emote" },
    finisher: { from: [{ names: "finisher" }], files: PICTURE, page: "finisher" },
    stage: {
      from: [{ names: "stage" }],
      files: { "": "picture", icon: "icon" },
      page: "stage",
    },
    fuse: {
      from: [{ names: "fuse" }],
      files: { "": "icon" },
      look: "is-sign",
      page: "fuse",
      isSmall: true,
    },
    title: { from: [{ names: "title" }], page: "title" },
  },
  doors: {},
  locale: fightersLocale,
  hasModels,
  modelUrl: (version, kind, key) =>
    kind === "stage" ? mapPageUrl(version, key) : modelPageUrl(version, key),
  pageUrl: (version, kind, key) =>
    hasFighters(version) ? fightersPageUrl(version, kind, key) : undefined,
};
