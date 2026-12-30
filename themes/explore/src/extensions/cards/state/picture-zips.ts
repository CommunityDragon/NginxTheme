// The zips of pictures that the menu over the lists offers.
import type { Translate } from "../../../lib/dict";
import type { PictureGroup } from "../../../lib/picture-zips";

/** of cards, The Path of Champions and the collection */
export const zipsOf = (t: Translate): PictureGroup[] => [
  { title: t("cards"), zips: { "card-art": "collectible", "card-art-others": "others" } },
  { title: t("champions"), zips: { champions: "pictures" } },
  { title: t("relics"), zips: { relics: "pictures" } },
  { title: t("regions"), zips: { regions: "pictures" } },
  { title: t("keywords"), zips: { keywords: "pictures" } },
  { title: t("guardians"), zips: { "guardian-icons": "icons", "guardian-portraits": "portraits" } },
  { title: t("boards"), zips: { "board-icons": "icons", "board-backgrounds": "loading" } },
  { title: t("cardbacks"), zips: { "card-backs": "pictures" } },
  { title: t("emotes"), zips: { emotes: "pictures" } },
  { title: t("icons"), zips: { "profile-icons": "pictures" } },
];
