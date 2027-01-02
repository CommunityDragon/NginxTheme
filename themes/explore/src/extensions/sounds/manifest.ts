// The sounds of the games: their view and where it puts things.
import type { Manifest } from "../../api";

/** ?view=sounds&champion=ahri&skin=14&lang=ja_jp in League, ?view=sounds&list=wushu in the other games */
export default {
  name: "Voice lines",
  description:
    "Plays and downloads the voice lines, effects, announcers and music of League, Teamfight Tactics, VALORANT, 2XKO and Legends of Runeterra.",
  page: true,
  contributes: {
    routes: [
      { path: "sounds", games: ["lol"], thing: "champion" },
      { path: "sounds/others", games: ["lol"], query: "show=others", thing: "bank" },
      { path: "sounds", games: ["tft", "val", "2xko", "lor"], thing: "list" },
    ],
    places: { view: true, "view.bar": true },
    library: [
      {
        match:
          "^(?:lol/(?:latest|pbe)|tft/(?:latest|pbe|\\d+\\.\\d+)|val/(?:latest|(?!11\\.00\\.00\\.3635925/)(?:7\\.(?:0[6-9]|[1-9]\\d)|(?:[89]|\\d\\d)\\.\\d\\d)\\.\\d+\\.\\d+)|2xko/(?:latest|(?!1\\.0\\.1/)\\d+\\.\\d+\\.\\d+)|lor/(?:latest|6\\.1[1-9]\\.\\d+|[7-9]\\.\\d+\\.\\d+|\\d{2,}\\.\\d+\\.\\d+))/$",
        group: "watch",
        order: 40,
        links: [{ label: "library.sounds", href: "#/sounds" }],
      },
    ],
  },
} satisfies Manifest;
