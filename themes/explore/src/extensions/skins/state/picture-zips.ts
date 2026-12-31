// The zips of pictures that the menu over the lists offers.
import type { Translate } from "../../../lib/dict";
import type { PictureGroup } from "../../../lib/picture-zips";

/** of skins and what else players collect */
export const zipsOf = (t: Translate): PictureGroup[] => [
  {
    title: t("skins"),
    kind: "skins",
    zips: {
      splashes: "splashes",
      "splashes-centered": "centered",
      tiles: "tiles",
      "loading-screens": "loading",
      chromas: "chromas",
    },
  },
  { title: t("icons"), kind: "icons", zips: { "profile-icons": "pictures" } },
  { title: t("emotes"), kind: "emotes", zips: { emotes: "pictures" } },
  { title: t("wards"), kind: "wards", zips: { wards: "pictures" } },
];
