// League's skins with their chromas and skin lines, the icons, emotes, wards and everything else players
// collect: its view, and the button to it.
import type { Manifest } from "../../api";

/** ?view=skins on a patch of League, &skin=103015 for a skin (lib/skins.ts has the patches too) */
export default {
  name: "League skins",
  description:
    "Every skin of League of Legends with its chromas, the skin lines, and all icons, emotes, wards and banners, with the patch each came in.",
  page: true,
  contributes: {
    routes: [
      { path: "skins", games: ["lol"], thing: "skin" },
      { path: "lines", games: ["lol"], query: "show=lines", thing: "line" },
      { path: "icons", games: ["lol"], query: "show=icons", thing: "icon" },
      { path: "emotes", games: ["lol"], query: "show=emotes", thing: "emote" },
      { path: "wards", games: ["lol"], query: "show=wards", thing: "ward" },
      { path: "banners", games: ["lol"], query: "show=banners", thing: "banner" },
      { path: "trophies", games: ["lol"], query: "show=trophies", thing: "trophy" },
      { path: "finishers", games: ["lol"], query: "show=finishers", thing: "finisher" },
    ],
    places: { view: true, "view.bar": true },
    library: [
      {
        match: "^lol/(?:latest|pbe|[7-9]\\.\\d+|\\d\\d\\.\\d+)/$",
        group: "collect",
        order: 10,
        links: [
          { label: "skins", href: "#/skins" },
          { label: "lines", href: "#/lines" },
          { label: "icons", href: "#/icons" },
          { label: "emotes", href: "#/emotes" },
          { label: "wards", href: "#/wards" },
          { label: "banners", href: "#/banners" },
          { label: "trophies", href: "#/trophies" },
          { label: "finishers", href: "#/finishers" },
        ],
      },
    ],
  },
} satisfies Manifest;
