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
    places: { "view.center": true },
    library: [
      {
        match: "^2xko/(?:latest|\\d+\\.\\d+\\.\\d+)/$",
        group: "play",
        order: 10,
        links: [
          { label: "fighters", href: "?view=fighters" },
          { label: "fuses", href: "?view=fighters&show=fuses" },
        ],
      },
      {
        match: "^2xko/(?:latest|\\d+\\.\\d+\\.\\d+)/$",
        group: "collect",
        order: 10,
        links: [
          { label: "skins", href: "?view=fighters&show=skins" },
          { label: "cards", href: "?view=fighters&show=cards" },
          { label: "stickers", href: "?view=fighters&show=stickers" },
          { label: "avatar", href: "?view=fighters&show=avatar" },
          { label: "titles", href: "?view=fighters&show=titles" },
          { label: "emotes", href: "?view=fighters&show=emotes" },
          { label: "taunts", href: "?view=fighters&show=taunts" },
          { label: "finishers", href: "?view=fighters&show=finishers" },
          { label: "stages", href: "?view=fighters&show=stages" },
        ],
      },
    ],
  },
} satisfies Manifest;
