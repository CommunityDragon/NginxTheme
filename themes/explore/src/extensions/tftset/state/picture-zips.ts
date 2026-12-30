// The zips of pictures that the menu over the lists offers.
import type { Translate } from "../../../lib/dict";
import type { PictureGroup } from "../../../lib/picture-zips";

/** of the units, traits, items and augments of the set */
export const zipsOf = (t: Translate): PictureGroup[] => [
  {
    title: t("champions"),
    zips: {
      "champion-icons": "icons",
      "champion-portraits": "portraits",
      "champion-splashes": "splashes",
      "ability-icons": "abilities",
    },
  },
  { title: t("traits"), zips: { "trait-icons": "icons" } },
  { title: t("items"), zips: { "item-icons": "icons" } },
  { title: t("augments"), zips: { "augment-icons": "icons" } },
];
