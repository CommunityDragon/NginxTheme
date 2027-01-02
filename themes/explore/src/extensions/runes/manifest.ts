// The Runes extension's manifest: its view.
import type { Manifest } from "../../api";

/** #/rune-trees; the folder with the runes' file has a button to it, and shows its own language */
export default {
  name: "Runes",
  description: "Runes and their trees, from the game data.",
  page: true,
  contributes: {
    routes: [
      {
        path: "rune-trees",
        games: ["lol"],
        thing: "#",
        folder: "plugins/rcp-be-lol-game-data/global/default/v1/",
        match: "^plugins/rcp-be-lol-game-data/global/[^/]+/v1/$",
      },
    ],
    places: { view: true },
    folderActions: [
      {
        match: "^lol/[^/]+/plugins/rcp-be-lol-game-data/global/[^/]+/v1/$",
        label: "runes.title",
        en: "Runes",
        icon: "layers",
        href: "#/rune-trees",
      },
    ],
  },
} satisfies Manifest;
