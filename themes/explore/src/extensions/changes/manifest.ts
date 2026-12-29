// What a patch of League or TFT changed: its view, and the button to it on the folder of a patch.
import type { Manifest } from "../../api";

/** ?view=changes on a patch's folder, and with &champion=ahri everything patches did to Ahri */
export default {
  name: "What changed",
  description:
    "What each patch of League and Teamfight Tactics changed: champions, items and everything new.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    folderActions: [
      {
        match: "^(?:lol|tft)/(?:latest|pbe|\\d+\\.\\d+)/$",
        label: "tools.changes",
        en: "What changed",
        icon: "changes",
        href: "?view=changes",
      },
    ],
  },
} satisfies Manifest;
