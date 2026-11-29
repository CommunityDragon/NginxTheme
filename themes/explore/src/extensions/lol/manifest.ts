import type { Manifest } from "../../core/ext/api";

// League of Legends, the main game: home and every page outside a game root are its pages
const V1 = "plugins/rcp-be-lol-game-data/global/default/v1/";
const AS = "plugins/rcp-be-lol-game-data/global/default/assets/";
export default {
  name: "League of Legends",
  description:
    "Its links in the nav, the game picker, the home tiles and the footer.",
  activate: [],
  contributes: {
    game: {
      color: "#22c3dd",
      shade: "#0e6a78",
      abbr: "LoL",
      main: true,
      channels: ["latest", "pbe"],
      home: { order: 1, versions: true, ghost: { version: "88.88" } },
      landHeight: {
        base: 1400,
        1240: 1455,
        860: 2213,
        851: 2291,
        643: 2370,
        539: 2448,
        435: 2605,
        375: 2624,
        364: 2644,
        360: 2661,
        331: 2975,
      },
      version: {
        url: "content-metadata.json",
        read: [{ field: "version", regex: "^\\d+\\.\\d+" }],
        // the folders before 10.1 carry the date of a 2019 bulk import, not when they shipped
        dated: "10.1",
      },
      views: [
        {
          path: "^plugins/rcp-be-lol-game-data/global/[^/]+/v1/champions/$",
          view: "champion",
        },
        {
          path: "^(game/assets/loadouts/summoneremblems|plugins/rcp-fe-lol-static-assets/global/[^/]+/ranked-emblem)/$",
          view: "emblem",
        },
        { path: "^cdragon/tft/$", view: "tftplan" },
      ],
      popular: [
        [
          "land.gChamps",
          [
            [`${V1}champion-summary.json`],
            [`${V1}champions/`],
            [`${V1}skins.json`],
            [`${V1}skinlines.json`],
            [`${V1}champion-icons/`],
            [`${V1}champion-splashes/`],
            ["game/data/characters/", "data/characters"],
            ["game/assets/characters/", "assets/characters"],
          ],
        ],
        [
          "land.gItems",
          [
            [`${V1}items.json`],
            [`${AS}items/icons2d/`, "land.c.itemIcons"],
            [`${V1}perks.json`],
            [`${V1}perkstyles.json`],
            [`${V1}perk-images/`],
            [`${V1}summoner-spells.json`],
          ],
        ],
        [
          "land.gProfile",
          [
            [`${V1}profile-icons/`],
            [`${V1}summoner-icons.json`],
            [`${V1}summoner-emotes.json`],
            [`${V1}summoner-banners.json`],
            [`${V1}ward-skins.json`],
            [`${V1}challenges.json`],
            [`${V1}regalia.json`],
            [`${V1}loot.json`],
          ],
        ],
        [
          "land.gModes",
          [
            [`${V1}queues.json`],
            [`${V1}maps.json`],
            [`${V1}cherry-augments.json`, "land.c.augments"],
            ["cdragon/arena/en_us.json", "arena/en_us.json"],
          ],
        ],
        [
          "land.gTft",
          [
            ["cdragon/tft/en_us.json", "tft/en_us.json"],
            [`${V1}tftchampions.json`],
            [`${V1}tfttraits.json`],
            [`${V1}tftitems.json`],
            [`${V1}tftsets.json`],
            [`${V1}companions.json`, "land.c.legends"],
          ],
        ],
        [
          "land.gText",
          [
            ["game/en_us/data/menu/en_us/lol.stringtable.json"],
            ["game/en_us/data/menu/en_us/tft.stringtable.json"],
            [`${V1}champion-choose-vo/`],
            ["cdragon/files.exported.txt"],
          ],
        ],
      ],
      // the channel cards' art (card.webp, card-pbe.webp)
      cards: { latest: "50% 22%", pbe: "50% 42%" },
    },
  },
} satisfies Manifest;
