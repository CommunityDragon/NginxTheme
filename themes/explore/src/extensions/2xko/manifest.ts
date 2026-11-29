import type { Manifest } from "../../core/ext/api";

// 2XKO. Its Unreal project is Lion, every champion and stage is a game feature plugin. It ships no
// card art the exporter converts yet: the card is Ahri from its attract-mode cinematic
// (2XKO_AttractMode_Cinematic_1080p_30fps_H264.mp4, at 0:41)
const LF = "lion/plugins/gamefeatures/";
export default {
  name: "2XKO",
  description:
    "Its links in the nav, the game picker, the home tiles and the footer.",
  activate: [],
  contributes: {
    game: {
      color: "#c6f35e",
      shade: "#3f6405",
      abbr: "2XKO",
      art: { position: "50% 12%" },
      channels: ["latest"],
      home: {
        order: 4,
        ghost: {
          version: "8.8",
          export: {
            files: 88888,
            bytes: 8.8e9,
            images: 88888,
            took: "28m",
            build: "8888888",
          },
        },
      },
      landHeight: {
        base: 743,
        1149: 823,
        1015: 1024,
        963: 1184,
        860: 1064,
        755: 1142,
        627: 1344,
        571: 1501,
        413: 1520,
        387: 1912,
        364: 1932,
        360: 1949,
      },
      // its export carries the version only in the pin id (2xko-live-windows-rls-patch-1-3-3-…)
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
        // a patch has all three numbers (its pin says rls-patch-1-3-3)
        patch: "^\\d+\\.\\d+\\.\\d+",
        shape: [11, 1],
        // its root came before its first export
        empty: true,
      },
      popular: [
        [
          "land.gFighters",
          [
            [`${LF}champions/`, "land.c.champions"],
            [`${LF}finishers/`, "land.c.finishers"],
            [`${LF}taunts/`, "land.c.taunts"],
            [`${LF}expressions/`, "land.c.expressions"],
          ],
        ],
        [
          "land.gStages",
          [
            [`${LF}stages/`, "land.c.stages"],
            [`${LF}rulesets/`, "land.c.rulesets"],
            [`${LF}teachingfights/`, "land.c.teaching"],
          ],
        ],
        [
          "land.gLooks",
          [
            [`${LF}avatars/`, "land.c.avatars"],
            [`${LF}store/`, "land.c.store"],
            [`${LF}themes/`, "land.c.themes"],
          ],
        ],
        [
          "land.gFiles",
          [
            ["lion/content/localization/", "land.c.localization"],
            ["cdragon/files.exported.txt"],
            ["cdragon/export.json"],
          ],
        ],
      ],
    },
  },
} satisfies Manifest;
