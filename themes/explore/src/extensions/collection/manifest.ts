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
    routes: [
      { path: "legends", games: ["tft"], thing: "legend" },
      { path: "arenas", games: ["tft"], query: "show=arenas", thing: "arena" },
      { path: "booms", games: ["tft"], query: "show=booms", thing: "boom" },
      { path: "portals", games: ["tft"], query: "show=portals", thing: "portal" },
      { path: "emotes", games: ["tft"], query: "show=emotes", thing: "emote" },
      { path: "icons", games: ["tft"], query: "show=icons", thing: "icon" },
    ],
    places: { view: true, "view.bar": true },
    library: [
      {
        match: "^tft/(?:latest|pbe|18\\.7|(?:19|[2-9]\\d)\\.\\d+)/$",
        group: "collect",
        order: 10,
        links: [
          { label: "legends", href: "#/legends" },
          { label: "arenas", href: "#/arenas" },
          { label: "booms", href: "#/booms" },
          { label: "portals", href: "#/portals" },
          { label: "emotes", href: "#/emotes" },
          { label: "icons", href: "#/icons" },
        ],
      },
    ],
  },
} satisfies Manifest;
