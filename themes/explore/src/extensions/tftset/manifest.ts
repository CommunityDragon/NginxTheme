// Teamfight Tactics' champions, traits, items and augments with their real numbers, and the odds of its
// shop: the view, and the button to it.
import type { Manifest } from "../../api";

/** the versions the server writes them for: 18.7, and all from 19.1 on (lib/tft-set.ts has them too) */
const VERSIONS = "(?:latest|pbe|18\\.7|(?:19|[2-9]\\d)\\.\\d+)";

/** ?view=tftset on a version of Teamfight Tactics, &champion=elise for a champion */
export default {
  name: "TFT champions and traits",
  description:
    "Every champion, trait, item and augment of the Teamfight Tactics set with its numbers for each star.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    folderActions: [
      {
        match: `^tft/${VERSIONS}/$`,
        label: "tools.tftset",
        en: "TFT champions and traits",
        icon: "sword",
        href: "?view=tftset",
      },
    ],
  },
} satisfies Manifest;
