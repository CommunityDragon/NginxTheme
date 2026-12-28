// The model viewer's manifest: its view and the button it adds to .skn files and their folders.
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
  },
} satisfies Manifest;
