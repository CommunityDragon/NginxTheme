// The zips of pictures that the menu over the lists offers.
import type { Translate } from "../../../lib/dict";
import type { PictureGroup } from "../../../lib/picture-zips";

/** of cards, The Path of Champions and the collection */
export const zipsOf = (t: Translate): PictureGroup[] => [
  {
    title: t("cards"),
    kind: "cards",
    zips: { "card-art": "collectible", "card-art-others": "others" },
  },
  { title: t("path"), kind: "champions", zips: { champions: "pictures" } },
  { title: t("relics"), kind: "relics", zips: { relics: "pictures" } },
  { title: t("regions"), kind: "regions", zips: { regions: "pictures" } },
  { title: t("keywords"), kind: "keywords", zips: { keywords: "pictures" } },
  {
    title: t("guardians"),
    kind: "guardians",
    zips: { "guardian-icons": "icons", "guardian-portraits": "portraits" },
  },
  {
    title: t("boards"),
    kind: "boards",
    zips: { "board-icons": "icons", "board-backgrounds": "loading" },
  },
  { title: t("cardbacks"), kind: "cardbacks", zips: { "card-backs": "pictures" } },
  { title: t("emotes"), kind: "emotes", zips: { emotes: "pictures" } },
  { title: t("icons"), kind: "icons", zips: { "profile-icons": "pictures" } },
];
