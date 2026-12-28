// The map viewer's manifest: its view and the button it adds to .mapgeo files and their folders.
import type { Manifest } from "../../api";

/** ?view=map on a folder of maps; the details panel offers it for .mapgeo files */
export default {
  name: "3D maps",
  description: "Shows Summoner's Rift, the TFT arenas and every other League map in 3D.",
  page: true,
  contributes: {
    view: true,
    places: { "view.root": true },
    fileActions: [
      {
        match: "\\.mapgeo$",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "?view=map&file={name}",
        folder: true,
      },
    ],
  },
} satisfies Manifest;
