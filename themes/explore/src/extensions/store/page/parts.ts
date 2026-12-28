// The parts of the Extensions page, for the side column and the row of links on narrow screens.
import type { Translate } from "../../../lib/dict";
import { added, devAddress } from "../state/added";
import { openPart, type StoreAddress } from "../state/address";
import { available, registry } from "../state/catalogue";
import { CATEGORIES } from "../state/entry";

const ICONS = {
  pictures: "image",
  files: "folder",
  links: "link",
  notes: "note",
  other: "star",
} as const;

export interface Part {
  address: StoreAddress;
  text: string;
  icon: string;
  count: number;
  isOpen: boolean;
  /** a little room above it in the side column */
  startsGroup?: boolean;
}

/** every part. A kind without any extension is left out. While the list is on its way it is not
 *  known which those are: all kinds but "other" show, so the links stay where they are */
export function parts(t: Translate): Part[] {
  const open = openPart.value;
  const kinds = CATEGORIES.map((category) => ({
    category,
    count: available.value.filter((entry) => entry.category === category).length,
  })).filter(({ category, count }) => (registry.value === null ? category !== "other" : count > 0));
  const addedCount = Object.keys(added.value).length;
  const isList = !open.id && !open.show;

  return [
    {
      address: {},
      text: t("all"),
      icon: "grid",
      count: available.value.length,
      isOpen: isList && !open.category,
    },
    ...kinds.map(({ category, count }) => ({
      address: { category },
      text: t(`categories.${category}`),
      icon: ICONS[category],
      count,
      isOpen: isList && open.category === category,
    })),
    {
      address: { show: "added" as const },
      text: t("added"),
      icon: "check",
      count: addedCount,
      isOpen: open.show === "added",
      startsGroup: true,
    },
    {
      address: { show: "dev" as const },
      text: t("dev.title"),
      icon: "braces",
      count: devAddress.value ? 1 : 0,
      isOpen: open.show === "dev",
    },
  ];
}
