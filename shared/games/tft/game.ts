import type { Game } from "../types.ts";

// Teamfight Tactics' own client. Its card art, from its export: a Blood Moon chibi store splash
// (t_chibi_bloodmoon_aatrox-2x-pc); pbe/'s the Star Guardian Jinx chibi (t_chibi_starguardian_jinx-2x-pc)
const GF = "tft/plugins/gamefeatures/";
const V1 = "/lol/latest/plugins/rcp-be-lol-game-data/global/default/v1/";
export default {
  color: "#a17bff",
  shade: "#5b38c9",
  abbr: "TFT",
  art: { position: "50% 30%" },
  channels: ["latest"],
  home: {
    order: 2,
    ghost: {
      version: "88.8",
      export: {
        files: 888888,
        bytes: 8.8e9,
        images: 888888,
        took: "28m",
        build: "8888888",
      },
    },
  },
  landHeight: {
    base: 635,
    1149: 715,
    1015: 887,
    963: 967,
    860: 1063,
    755: 1142,
    627: 1313,
    571: 1392,
    387: 1706,
    364: 1725,
    360: 1742,
  },
  // its export carries the version only in the pin id (tft-live-windows-rls-18.7.0-…), whose folder is
  // 18.7
  version: {
    url: "cdragon/export.json",
    read: [
      { field: "meta.version" },
      {
        field: "meta.pin",
        regex: "-rls-(\\d+\\.\\d+(?:\\.\\d+)??)(?:\\.0)?-\\d{5,}-",
      },
    ],
    newest: true,
    shape: [8, 0],
  },
  popular: [
    [
      "land.gSet",
      [
        [`${GF}{set}/content/champions/`, "land.c.champions"],
        [`${GF}{set}/content/traits/`, "land.c.traits"],
        [`${GF}{set}/content/charms/`, "land.c.charms"],
        [`${GF}{set}/content/shared/`, "land.c.shared"],
      ],
    ],
    [
      "land.gCosmetics",
      [
        [`${GF}cosmeticloadoutmanifest/content/thumbnails/`, "land.c.thumbnails"],
        [`${GF}emote_summoner/content/`, "land.c.emotes"],
        [`${GF}profileicons/content/`, "land.c.profileIcons"],
        [GF, "land.c.features"],
      ],
    ],
    [
      "land.gUi",
      [
        [`${GF}ui_shared/content/textures/icons/`, "land.c.icons"],
        [`${GF}ui_shared/content/textures/raritygems/`, "land.c.rarity"],
      ],
    ],
    [
      "land.gLolTft",
      [
        ["/lol/latest/cdragon/tft/en_us.json", "tft/en_us.json"],
        [`${V1}tftchampions.json`],
        [`${V1}tfttraits.json`],
        [`${V1}tftitems.json`],
      ],
    ],
    [
      "land.gFiles",
      [
        ["tft/content/localization/game/en-us/game.json", "en-us/game.json"],
        ["cdragon/files.exported.txt"],
        ["cdragon/export.json"],
      ],
    ],
  ],
} satisfies Game;
