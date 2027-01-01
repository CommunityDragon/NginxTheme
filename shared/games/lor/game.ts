import type { Game } from "../types.ts";

// Legends of Runeterra. Its groups are its Unity asset library, a folder per kind of art; its card
// art the Infernal Pantheon card (illustrations/assigned/05mt003in_pantheon_infernal); no PBE
const AL = "assets/assetlibrary/";
export default {
  color: "#e0ae4f",
  shade: "#755410",
  abbr: "LoR",
  art: { position: "50% 30%" },
  channels: ["latest"],
  home: {
    order: 5,
    ghost: {
      version: "8.88",
      export: { files: 888888, bytes: 18.8e9, images: 88888, took: "8s" },
    },
  },
  landHeight: {
    base: 554,
    1025: 638,
    860: 730,
    717: 918,
    657: 966,
    640: 926,
    497: 1070,
  },
  // its export carries no version: the newest version folder of its root (/json/lor/)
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
  },
  popular: [
    [
      "land.gCards",
      [
        [`${AL}illustrations/assigned/`, "land.c.cardArt"],
        [`${AL}cardartatlas/`, "land.c.atlases"],
        [`${AL}champmoments/`, "land.c.levelUps"],
        [`${AL}spells/`, "land.c.spells"],
      ],
    ],
    [
      "land.gBoards",
      [
        [`${AL}playmats/`, "land.c.boards"],
        [`${AL}cardbacks/`, "land.c.cardBacks"],
        [`${AL}pets/`, "land.c.guardians"],
        [`${AL}emotes/`, "land.c.emotes"],
        [`${AL}playericons/`, "land.c.playerIcons"],
      ],
    ],
    [
      "land.gWorld",
      [
        [`${AL}worldmap/regions/`, "land.c.regions"],
        [`${AL}comics/`, "land.c.comics"],
        ["video/", "land.c.videos"],
      ],
    ],
    [
      "land.gFiles",
      [
        ["gameplaydata/localizedtext_en_us.json"],
        ["cdragon/files.exported.txt"],
        ["cdragon/export.json"],
      ],
    ],
  ],
} satisfies Game;
