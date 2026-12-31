// The zips of pictures that the menu over the lists offers.
import type { Translate } from "../../../lib/dict";
import type { PictureGroup } from "../../../lib/picture-zips";

/** of agents, weapons, maps and what players collect */
export const zipsOf = (t: Translate): PictureGroup[] => [
  {
    title: t("agents"),
    kind: "agents",
    zips: { "agent-icons": "icons", "agent-portraits": "portraits", "ability-icons": "abilities" },
  },
  { title: t("weapons"), kind: "weapons", zips: { weapons: "pictures" } },
  {
    title: t("skins"),
    kind: "skins",
    zips: { "weapon-skins": "pictures", "weapon-skin-colours": "colours" },
  },
  {
    title: t("cards"),
    kind: "cards",
    zips: { cards: "pictures", "cards-wide": "wide", "cards-small": "small" },
  },
  { title: t("sprays"), kind: "sprays", zips: { sprays: "pictures" } },
  { title: t("buddies"), kind: "buddies", zips: { buddies: "pictures" } },
  { title: t("maps"), kind: "maps", zips: { maps: "pictures", minimaps: "minimaps" } },
  { title: t("ranks"), kind: "ranks", zips: { ranks: "pictures" } },
];
