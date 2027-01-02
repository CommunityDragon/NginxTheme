// The emblem view's manifest: its view.
import type { Manifest } from "../../api";

/** #/emblems; the folders of the emblems have a button to it */
export default {
  name: "Emblems",
  description: "Summoner and ranked emblems as a gallery.",
  page: true,
  contributes: {
    routes: [
      {
        path: "emblems",
        games: ["lol"],
        thing: "#",
        folder: "plugins/rcp-fe-lol-static-assets/global/default/ranked-emblem/",
        match:
          "^(?:game/assets/loadouts/summoneremblems|plugins/rcp-fe-lol-static-assets/global/[^/]+/ranked-emblem)/$",
      },
    ],
    places: { view: true },
    folderActions: [
      {
        match:
          "^lol/[^/]+/(?:game/assets/loadouts/summoneremblems|plugins/rcp-fe-lol-static-assets/global/[^/]+/ranked-emblem)/$",
        label: "emblem.title",
        en: "Ranked emblems",
        icon: "panels",
        href: "#/emblems",
      },
    ],
  },
} satisfies Manifest;
