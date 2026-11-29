import type { Manifest } from "../../core/ext/api";

// VALORANT. Its card art is the main menu background (ui_homepage_bg); no PBE, so no pbe card
const SC = "shootergame/content/";
const UI = `${SC}ui/shared/`;
export default {
  name: "VALORANT",
  description:
    "Its links in the nav, the game picker, the home tiles and the footer.",
  activate: [],
  contributes: {
    game: {
      color: "#ff4655",
      shade: "#a8192f",
      abbr: "VAL",
      art: { position: "50% 28%", phone: "84% 30%" },
      channels: ["latest"],
      home: {
        order: 3,
        // no build: its folder's name ends in it, so that is there already
        ghost: {
          version: "88.88",
          export: { files: 888888, bytes: 38.8e9, images: 88888, took: "48m" },
        },
      },
      landHeight: {
        base: 585,
        1015: 757,
        963: 837,
        860: 910,
        627: 1081,
        571: 1160,
        413: 1178,
        387: 1257,
        364: 1276,
        360: 1293,
      },
      version: {
        url: "cdragon/export.json",
        read: [
          { field: "meta.version" },
          {
            field: "meta.pin",
            regex: "-rls-(?:patch-)?(\\d+(?:[.-]\\d+)+?)-\\d{5,}-",
          },
        ],
        newest: true,
        // its folders end in the client build ("13.10.00.5893614")
        build: "\\.(\\d{6,})$",
        shape: [3, 0],
      },
      popular: [
        [
          "land.gAgents",
          [
            [`${UI}icons/character/full_portraits/`, "land.c.portraits"],
            [`${UI}icons/character/kilfeed/`, "land.c.killfeed"],
            [`${UI}icons/character/minimap_thumbnails/`, "land.c.minimap"],
            [`${SC}characters/`, "land.c.agents"],
          ],
        ],
        [
          "land.gWeapons",
          [
            [`${SC}equippables/guns/`, "land.c.guns"],
            [`${SC}equippables/melee/`, "land.c.melee"],
            [`${SC}equippables/buddies/`, "land.c.buddies"],
            [`${SC}equippables/finishers/`, "land.c.finishers"],
          ],
        ],
        [
          "land.gProfile",
          [
            [`${SC}personalization/playercards/`, "land.c.cards"],
            [`${SC}personalization/sprays/`, "land.c.sprays"],
            [`${SC}personalization/levelborders/`, "land.c.borders"],
            [`${UI}competitive/competitivetiers/large/`, "land.c.ranks"],
            [`${SC}currencies/`, "land.c.currencies"],
          ],
        ],
        [
          "land.gModes",
          [
            [`${SC}maps/`, "land.c.maps"],
            [`${SC}gamemodes/`, "land.c.modes"],
          ],
        ],
        [
          "land.gFiles",
          [
            [`${SC}localization/game/en-us/game.json`, "en-us/game.json"],
            ["cdragon/files.exported.txt"],
            ["cdragon/export.json"],
          ],
        ],
      ],
    },
  },
} satisfies Manifest;
