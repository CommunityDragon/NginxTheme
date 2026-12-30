// What players of Teamfight Tactics collect: its view, and the button to it.
import type { Manifest } from "../../api";

/** ?view=collection on a version of Teamfight Tactics, &legend=chibiahri_base_classic for a little legend
 *  (lib/tft-collection.ts has the versions too) */
export default {
  name: "TFT collection",
  description:
    "Every little legend with its stars, all arenas, booms, portals, emotes and icons of Teamfight Tactics.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    folderActions: [
      {
        match: "^tft/(?:latest|pbe|18\\.7|(?:19|[2-9]\\d)\\.\\d+)/$",
        label: "tools.collection",
        en: "TFT collection",
        icon: "shirt",
        href: "?view=collection",
      },
    ],
  },
} satisfies Manifest;
