// Teamfight Tactics' champions, traits, items and augments with their real numbers, and the odds of its
// shop: the view, and the button to it.
import type { Manifest } from "../../api";

/** the versions the server writes them for: 18.7, and all from 19.1 on (lib/tft-set.ts has them too) */
const VERSIONS = "(?:latest|pbe|18\\.7|(?:19|[2-9]\\d)\\.\\d+)";
/** and the patches of League it was a part of, 10.19 to 16.16 (lib/tft-old-sets.ts) */
const LEAGUE_PATCHES = "(?:10\\.(?:19|2\\d)|1[1-5]\\.\\d+|16\\.(?:\\d|1[0-6]))";

/** ?view=tftset on a version of Teamfight Tactics or an old patch of League, &champion=elise for a champion */
export default {
  name: "TFT champions and traits",
  description:
    "Every champion, trait, item and augment of the Teamfight Tactics set with its numbers for each star.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    library: [
      {
        match: `^(?:tft/${VERSIONS}|lol/${LEAGUE_PATCHES})/$`,
        group: "play",
        order: 10,
        links: [
          { label: "champions", href: "?view=tftset" },
          { label: "traits", href: "?view=tftset&show=traits" },
          { label: "items", href: "?view=tftset&show=items" },
          { label: "augments", href: "?view=tftset&show=augments" },
          { label: "shop", href: "?view=tftset&show=shop" },
        ],
      },
    ],
  },
} satisfies Manifest;
