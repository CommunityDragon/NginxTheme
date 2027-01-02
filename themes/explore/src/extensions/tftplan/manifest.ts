// The TFT planner's manifest: its view.
import type { Manifest } from "../../api";

/** #/planner; the folder of TFT's data has a button to it */
export default {
  name: "TFT planner",
  description: "TFT sets, units and traits.",
  page: true,
  contributes: {
    routes: [
      { path: "planner", games: ["lol", "tft"], match: "^cdragon/tft/$", hash: ["team", "group"] },
    ],
    places: { view: true },
    folderActions: [
      {
        match: "^(?:lol|tft)/[^/]+/cdragon/tft/$",
        label: "tools.tftplan",
        en: "Team planner",
        icon: "blocks",
        href: "#/planner",
      },
    ],
    library: [
      {
        match: "^tft/(?:latest|pbe)/$",
        group: "play",
        order: 20,
        links: [{ label: "tools.tftplan", href: "#/planner" }],
      },
    ],
  },
} satisfies Manifest;
