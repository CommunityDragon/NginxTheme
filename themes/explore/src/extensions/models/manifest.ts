// The 3D models of Teamfight Tactics: its view, and the button to it.
import type { Manifest } from "../../api";

/** ?view=models on a version of Teamfight Tactics, &model=elise19 for one of them (lib/tft-models.ts has the
 *  versions too) */
export default {
  name: "TFT 3D models",
  description:
    "Champions, monsters, little legends and arenas of Teamfight Tactics in 3D, with their animations.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    // the files are in cdragon/models/, and the view is on their version's own folder
    fileActions: [
      {
        match: "^(.+)\\.glb$",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "../../?view=models&model={1}",
      },
    ],
    folderActions: [
      {
        match: "^tft/(?:latest|pbe|19\\.(?:[2-9]|\\d\\d+)|[2-9]\\d\\.\\d+)/$",
        label: "tools.models",
        en: "TFT 3D models",
        icon: "cube",
        href: "?view=models",
      },
      {
        match: "^tft/[^/]+/cdragon/models/$",
        label: "tools.models",
        en: "TFT 3D models",
        icon: "cube",
        href: "../../?view=models",
      },
    ],
  },
} satisfies Manifest;
