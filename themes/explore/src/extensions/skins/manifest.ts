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
    view: true,
    places: { "view.center": true },
    library: [
      {
        match: "^lol/(?:latest|pbe|[7-9]\\.\\d+|\\d\\d\\.\\d+)/$",
        group: "collect",
        order: 10,
        links: [
          { label: "skins", href: "?view=skins" },
          { label: "lines", href: "?view=skins&show=lines" },
          { label: "icons", href: "?view=skins&show=icons" },
          { label: "emotes", href: "?view=skins&show=emotes" },
          { label: "wards", href: "?view=skins&show=wards" },
          { label: "banners", href: "?view=skins&show=banners" },
          { label: "trophies", href: "?view=skins&show=trophies" },
          { label: "finishers", href: "?view=skins&show=finishers" },
        ],
      },
    ],
  },
} satisfies Manifest;
