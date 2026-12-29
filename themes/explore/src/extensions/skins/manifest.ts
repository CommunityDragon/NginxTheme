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
    places: { "view.center": true, "view.side": true },
    folderActions: [
      {
        match: "^lol/(?:latest|pbe|[7-9]\\.\\d+|\\d\\d\\.\\d+)/$",
        label: "tools.skins",
        en: "League skins",
        icon: "shirt",
        href: "?view=skins",
      },
    ],
  },
} satisfies Manifest;
