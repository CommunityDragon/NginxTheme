// What a patch of a game changed: its view, and the button to it on the folder of a patch.
import type { Manifest } from "../../api";

/** ?view=changes on a patch's folder, and with &champion=ahri everything patches did to Ahri */
export default {
  name: "What changed",
  description:
    "What each patch of League, Teamfight Tactics, VALORANT, 2XKO and Legends of Runeterra changed, and everything new.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    library: [
      {
        match: "^(?:(?:lol|tft)/(?:latest|pbe|\\d+\\.\\d+)|(?:val|2xko|lor)/latest|val/\\d+(?:\\.\\d+){3}|2xko/\\d+(?:\\.\\d+){2}|lor/(?:1\\.1[2-9]|\\d{2,}\\.\\d+|[2-9]\\.\\d+)\\.\\d+)/$",
        group: "patches",
        order: 10,
        links: [
          { label: "tools.changes", href: "?view=changes" },
        ],
      },
    ],
  },
} satisfies Manifest;
