// The sounds of the games: their view and where it puts things.
import type { Manifest } from "../../api";

/** ?view=sounds&champion=ahri&skin=14&lang=ja_jp in League, ?view=sounds&list=wushu in the other games */
export default {
  name: "Voice lines",
  description:
    "Plays and downloads the voice lines, effects, announcers and music of League, Teamfight Tactics, VALORANT, 2XKO and Legends of Runeterra.",
  page: true,
  contributes: { view: true, places: { "view.center": true, "view.side": true } },
} satisfies Manifest;
