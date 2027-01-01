// The model viewer's manifest: its view, and the buttons to it for .skn files and for the folders of a
// character.
import type { Manifest } from "../../api";

/** ?view=model on a character's folder; the details panel offers it for .skn files */
export default {
  name: "3D models",
  description:
    "Shows a League character in 3D with its animations and effects, and saves it as .glb.",
  page: true,
  contributes: {
    view: true,
    places: { "view.root": true },
    library: [
      {
        match: "^lol/(?:latest|pbe|10\\.(?:1[2-9]|2\\d)|1[1-9]\\.\\d+|[2-9]\\d\\.\\d+)/$",
        group: "watch",
        order: 10,
        links: [
          { label: "library.models", href: "game/data/characters/ahri/?view=model" },
        ],
      },
    ],
    fileActions: [
      {
        match: "\\.skn$",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "?view=model&file={name}",
        folder: true,
      },
    ],
    folderActions: [
      {
        // the patches before 10.12 have no .skn files
        match:
          "^lol/(?:latest|pbe|10\\.(?:1[2-9]|2\\d)|1[1-9]\\.\\d+|[2-9]\\d\\.\\d+)/game/(?:assets|data)/characters/[^/]+/",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "?view=model",
      },
    ],
  },
} satisfies Manifest;
