// The zips of pictures that the menu over the lists offers.
import type { Translate } from "../../../lib/dict";
import type { PictureGroup } from "../../../lib/picture-zips";

/** of agents, weapons, maps and what players collect */
export const zipsOf = (t: Translate): PictureGroup[] => [
  {
    title: t("agents"),
    zips: { "agent-icons": "icons", "agent-portraits": "portraits", "ability-icons": "abilities" },
  },
  { title: t("weapons"), zips: { weapons: "pictures" } },
  { title: t("skins"), zips: { "weapon-skins": "pictures", "weapon-skin-colours": "colours" } },
  { title: t("cards"), zips: { cards: "pictures", "cards-wide": "wide", "cards-small": "small" } },
  { title: t("sprays"), zips: { sprays: "pictures" } },
  { title: t("buddies"), zips: { buddies: "pictures" } },
  { title: t("maps"), zips: { maps: "pictures", minimaps: "minimaps" } },
  { title: t("ranks"), zips: { ranks: "pictures" } },
];
