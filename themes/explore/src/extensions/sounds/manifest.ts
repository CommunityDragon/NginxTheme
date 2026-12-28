// The sounds of the game: their view and where it puts things.
import type { Manifest } from "../../api";

/** ?view=sounds&champion=ahri&skin=14&lang=ja_jp */
export default {
  name: "Voice lines",
  description:
    "Plays and downloads every champion's voice lines and effects, announcers, music and more.",
  page: true,
  contributes: { view: true, places: { "view.center": true, "view.side": true } },
} satisfies Manifest;
