// The zips of pictures that the menu over the lists offers.
import type { Translate } from "../../../lib/dict";
import type { PictureGroup } from "../../../lib/picture-zips";

/** of champions, items, runes and augments */
export const zipsOf = (t: Translate): PictureGroup[] => [
  {
    title: t("champions"),
    zips: {
      "champion-icons": "icons",
      "ability-icons": "abilities",
      splashes: "splashes",
      "splashes-centered": "centered",
      tiles: "tiles",
      "loading-screens": "loading",
    },
  },
  { title: t("items"), zips: { "item-icons": "icons" } },
  { title: t("runes"), zips: { "rune-icons": "icons" } },
  { title: t("augments"), zips: { "augment-icons": "icons", "augment-icons-large": "iconsLarge" } },
];
