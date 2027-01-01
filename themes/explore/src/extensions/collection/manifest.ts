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
    places: { "view.center": true },
    library: [
      {
        match: "^tft/(?:latest|pbe|18\\.7|(?:19|[2-9]\\d)\\.\\d+)/$",
        group: "collect",
        order: 10,
        links: [
          { label: "legends", href: "?view=collection" },
          { label: "arenas", href: "?view=collection&show=arenas" },
          { label: "booms", href: "?view=collection&show=booms" },
          { label: "portals", href: "?view=collection&show=portals" },
          { label: "emotes", href: "?view=collection&show=emotes" },
          { label: "icons", href: "?view=collection&show=icons" },
        ],
      },
    ],
  },
} satisfies Manifest;
