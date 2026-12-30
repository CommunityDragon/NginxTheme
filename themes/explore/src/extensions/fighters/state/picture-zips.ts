// The zips of pictures that the menu over the lists offers.
import type { Translate } from "../../../lib/dict";
import type { PictureGroup } from "../../../lib/picture-zips";

/** of fighters, skins and stages */
export const zipsOf = (t: Translate): PictureGroup[] => [
  { title: t("fighters"), zips: { "fighter-icons": "icons", "fighter-portraits": "portraits" } },
  { title: t("skins"), zips: { skins: "pictures" } },
  { title: t("stages"), zips: { stages: "pictures" } },
];
