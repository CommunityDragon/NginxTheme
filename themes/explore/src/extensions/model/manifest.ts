// The model viewer's manifest: its view, and the buttons to it for .skn files and for the folders of a
// character.
import type { Manifest } from "../../api";

/** how high the character is in the details panel, with its skins */
const PREVIEW = 340;

/** #/models/ahri; on a folder of a character it shows what is there, and #/models/file/ahri_base.skn a file of the
 *  folder one is on. The details panel has both in small */
export default {
  name: "3D models",
  description:
    "Shows a League character in 3D with its animations and effects, and saves it as .glb.",
  page: true,
  contributes: {
    routes: [
      {
        path: "models",
        games: ["lol"],
        first: "ahri",
        folder: "game/data/characters/{thing}/",
        match: "^game/(?:data|assets)/characters/([^/]+)/",
        hash: ["skin", "form", "clip"],
      },
      {
        path: "models/file",
        games: ["lol"],
        thing: "file",
        here: true,
        hash: ["skin", "form", "clip"],
      },
    ],
    places: { view: true, preview: true },
    library: [
      {
        match: "^lol/(?:latest|pbe|10\\.(?:1[2-9]|2\\d)|1[1-9]\\.\\d+|[2-9]\\d\\.\\d+)/$",
        group: "watch",
        order: 10,
        links: [{ label: "library.models", href: "#/models" }],
      },
    ],
    fileActions: [
      {
        match: "\\.skn$",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "#/models/file/{name}",
        folder: true,
        preview: PREVIEW,
      },
      {
        match: "\\.anm$",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "#/models/file/{name}",
        preview: PREVIEW,
      },
      {
        // what the game says of a skin: the button for that is the BIN viewer's
        match: "^skin\\d+\\.bin(?:\\.json)?$",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "#/models/file/{name}",
        isExtra: true,
        preview: PREVIEW,
      },
    ],
    folderActions: [
      {
        // the patches before 10.12 have no .skn files
        match:
          "^lol/(?:latest|pbe|10\\.(?:1[2-9]|2\\d)|1[1-9]\\.\\d+|[2-9]\\d\\.\\d+)/game/(?:assets|data)/characters/([^/]+)/",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "#/models/{1}",
        preview: PREVIEW,
      },
    ],
  },
} satisfies Manifest;
