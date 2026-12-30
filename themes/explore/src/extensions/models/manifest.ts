// The 3D models of Teamfight Tactics, VALORANT, 2XKO and Runeterra: their view, and the buttons to it.
import type { Manifest } from "../../api";

/** ?view=models on a version of one of the games, &model=elise19 for one of them (lib/models-url.ts has the
 *  versions too) */
export default {
  name: "3D models",
  description:
    "The champions, little legends and arenas of Teamfight Tactics, VALORANT's weapon skins, gun buddies and agents, 2XKO's fighters, and Runeterra's guardians and boards in 3D, with their colours and animations.",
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
        match:
          "^val/(?:latest|(?:13\\.(?:1[1-9]|[2-9]\\d)|(?:1[4-9]|[2-9]\\d)\\.\\d\\d)\\.\\d\\d\\.\\d+)/$",
        label: "tools.models_val",
        en: "VALORANT 3D models",
        icon: "cube",
        href: "?view=models",
      },
      {
        match:
          "^2xko/(?:latest|1\\.3\\.(?:[3-9]|\\d\\d+)|1\\.(?:[4-9]|\\d\\d+)\\.\\d+|(?:[2-9]|\\d\\d+)\\.\\d+\\.\\d+)/$",
        label: "tools.models_2xko",
        en: "2XKO 3D models",
        icon: "cube",
        href: "?view=models",
      },
      {
        match:
          "^lor/(?:latest|7\\.11\\.(?:1[6-9]|[2-9]\\d|\\d{3,})|7\\.(?:1[2-9]|[2-9]\\d)\\.\\d+|(?:[89]|\\d\\d+)\\.\\d+\\.\\d+)/$",
        label: "tools.models_lor",
        en: "Runeterra 3D models",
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
      {
        match: "^val/[^/]+/cdragon/models/$",
        label: "tools.models_val",
        en: "VALORANT 3D models",
        icon: "cube",
        href: "../../?view=models",
      },
      {
        match: "^2xko/[^/]+/cdragon/models/$",
        label: "tools.models_2xko",
        en: "2XKO 3D models",
        icon: "cube",
        href: "../../?view=models",
      },
      {
        match: "^lor/[^/]+/cdragon/models/$",
        label: "tools.models_lor",
        en: "Runeterra 3D models",
        icon: "cube",
        href: "../../?view=models",
      },
    ],
  },
} satisfies Manifest;
