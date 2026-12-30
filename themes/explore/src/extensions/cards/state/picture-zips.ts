// The zips of pictures that the menu over the lists offers.
import type { Translate } from "../../../lib/dict";
import type { PictureGroup } from "../../../lib/picture-zips";

/** of cards and The Path of Champions */
export const zipsOf = (t: Translate): PictureGroup[] => [
  { title: t("cards"), zips: { "card-art": "collectible", "card-art-others": "others" } },
  { title: t("champions"), zips: { champions: "pictures" } },
  { title: t("relics"), zips: { relics: "pictures" } },
  { title: t("regions"), zips: { regions: "pictures" } },
  { title: t("keywords"), zips: { keywords: "pictures" } },
];
