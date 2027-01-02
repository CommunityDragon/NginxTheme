// The champion view's manifest: its view.
import type { Manifest } from "../../api";

/** #/profiles; the folder of the champions has a button to it, and shows its own language */
export default {
  name: "Champions",
  description: "Champions with their skins and abilities, on the champions folder.",
  page: true,
  contributes: {
    routes: [
      {
        path: "profiles",
        games: ["lol"],
        thing: "#",
        folder: "plugins/rcp-be-lol-game-data/global/default/v1/champions/",
        match: "^plugins/rcp-be-lol-game-data/global/[^/]+/v1/champions/$",
      },
    ],
    places: { view: true },
    folderActions: [
      {
        match: "^lol/[^/]+/plugins/rcp-be-lol-game-data/global/[^/]+/v1/champions/$",
        label: "champion.title",
        en: "Champions",
        icon: "sword",
        href: "#/profiles",
      },
    ],
  },
} satisfies Manifest;
