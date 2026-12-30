// VALORANT: agents, weapons with their skins, and everything players collect.
import { hasModels, mapPageUrl, modelPageUrl } from "../../../../lib/models-url.ts";
import { agentsLocale, agentsPageUrl, hasAgents } from "../../../../lib/valorant.ts";
import type { GameFacts } from "./facts.ts";

const PICTURE = { "": "picture" };

export const VALORANT: GameFacts = {
  prefix: "val/",
  shelves: 6,
  kinds: {
    agent: {
      from: [{ names: "agent" }],
      isByName: true,
      files: {
        portrait: "portraits.full",
        square: "portraits.icon",
        minimap: "portraits.minimap",
        killfeed: "portraits.killfeed",
        "role-icon": "role.icon",
        "ability-icon/{ability}": "picture",
      },
      parts: { ability: { in: "abilities", id: "slot" } },
      look: "is-square",
      page: "agent",
    },
    weapon: {
      from: [{ names: "weapon" }],
      isByName: true,
      files: { "": "picture", icon: "icon" },
      own: ["skin"],
      page: "weapon",
    },
    skin: {
      from: [{ names: "skin" }],
      files: {
        "": "picture",
        "level/{level}": "picture",
        "colour/{colour}": "picture",
        "colour/{colour}/swatch": "swatch",
      },
      parts: { level: { in: "levels", id: "level" }, colour: { in: "colours" } },
      page: "skin",
    },
    theme: {
      from: [{ names: "theme" }],
      files: { "": "picture", symbol: "symbol" },
      page: "theme",
    },
    card: {
      from: [{ names: "card" }],
      label: "playerCard",
      files: { "": "large", wide: "wide", small: "small" },
      look: "is-square",
      page: "card",
    },
    spray: { from: [{ names: "spray" }], files: PICTURE, page: "spray" },
    buddy: { from: [{ names: "buddy" }], files: PICTURE, page: "buddy" },
    flex: { from: [{ names: "flex" }], files: PICTURE, page: "flex" },
    border: { from: [{ names: "border" }], files: PICTURE, page: "border" },
    title: { from: [{ names: "title" }], page: "title" },
    map: {
      from: [{ names: "map" }],
      files: { "": "picture", background: "background", preview: "preview", minimap: "minimap" },
      page: "map",
    },
    mode: { from: [{ names: "mode" }], files: { "": "picture", icon: "icon" }, page: "mode" },
    rank: {
      from: [{ names: "rank" }],
      files: { "": "picture", up: "up", down: "down" },
      page: "rank",
      isSmall: true,
    },
    tier: { from: [{ names: "tier" }], files: { "": "icon" }, isSmall: true },
    shield: {
      from: [{ names: "shield" }],
      files: { "": "icon" },
      look: "is-sign",
      page: "shield",
      isSmall: true,
    },
    currency: {
      from: [{ names: "currency" }],
      files: PICTURE,
      look: "is-sign",
      page: "currency",
      isSmall: true,
    },
  },
  doors: {
    ability: {
      from: { names: "ability" },
      to: (key) => {
        const [agent, slot] = key.split("/");
        return { kind: "agent", key: agent, link: `ability-icon/${slot.toLowerCase()}` };
      },
    },
  },
  locale: agentsLocale,
  hasModels,
  modelUrl: (version, kind, key) =>
    kind === "map" ? mapPageUrl(version, key) : modelPageUrl(version, key),
  pageUrl: (version, kind, key) =>
    hasAgents(version) ? agentsPageUrl(version, kind, key) : undefined,
};
