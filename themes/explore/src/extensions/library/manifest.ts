// The manifest of the Tools sheet and of the one for a folder: the buttons that open them, and the one on a version's
// own folder.
import type { Manifest } from "../../api";

/** everything there is to see of a game, from any page (contributes.library of every view). Off, its buttons are plain
 *  links to the game's home page, which has the same */
export default {
  name: "Tools",
  description: "Everything there is to see of a game, from any page.",
  page: true,
  contributes: {
    places: { overlay: true },
    triggers: {
      "library.button": { run: "library.open" },
      "folder.button": { run: "library.folder" },
    },
    commands: { "library.open": {}, "library.folder": {} },
    folderActions: [
      {
        match: "^(?:lol|tft|val|2xko|lor)/[^/]+/$",
        label: "footer.tools",
        en: "Tools",
        icon: "layers",
        href: "../",
        opens: "library",
      },
    ],
  },
} satisfies Manifest;
