// What a League patch changed: its view, and the button to it on the folder of a patch.
import type { Manifest } from "../../api";

/** ?view=changes on a patch's folder, and with &champion=ahri everything patches did to Ahri */
export default {
  name: "What changed",
  description: "What each League patch changed: champions, items, new skins and files.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    folderActions: [
      {
        match: "^lol/(?:latest|pbe|\\d+\\.\\d+)/$",
        label: "tools.changes",
        en: "What changed",
        icon: "changes",
        href: "?view=changes",
      },
    ],
  },
} satisfies Manifest;
