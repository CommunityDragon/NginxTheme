// 2XKO's fighters with their moves, their skins and everything players collect: its view, and the button to
// it.
import type { Manifest } from "../../api";

/** ?view=fighters on a version of 2XKO, &fighter=ahri for a fighter (lib/two-xko.ts has the versions too) */
export default {
  name: "2XKO fighters",
  description:
    "Every fighter of 2XKO with their moves and a video of each, their skins, and everything players collect.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    folderActions: [
      {
        match: "^2xko/(?:latest|\\d+\\.\\d+\\.\\d+)/$",
        label: "tools.fighters",
        en: "2XKO fighters",
        icon: "sword",
        href: "?view=fighters",
      },
    ],
  },
} satisfies Manifest;
