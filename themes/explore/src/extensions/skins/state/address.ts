// What the page shows, and its address: ?view=skins for all skins, and &show=lines, &show=icons and so on for
// the other lists. &skin=103015, &line=91, &icon=… is one of them; on the page of a skin, &chroma=103060 is the
// picked chroma, and &form=147002 what a skin with several forms looks like later. The filters stand beside
// it: &of=ahri&theme=91&rarity=legendary&patch=16.24&q=star, and &own=recall for skins with a recall of their own.
import { createListAddress } from "../../../lib/list-address.ts";

/** the kinds of things there are, and what the address calls one of each, as cdragon/collectibles does */
export const PARAMETERS = {
  skins: "skin",
  lines: "line",
  icons: "icon",
  emotes: "emote",
  wards: "ward",
  banners: "banner",
  trophies: "trophy",
  finishers: "finisher",
} as const;

export type Kind = keyof typeof PARAMETERS;

/** in the order they lie beside each other */
export const KINDS = Object.keys(PARAMETERS) as Kind[];

/** `of` is a champion and `theme` a skin line, whose own word is that of its page. `own` is what a skin has that the
 *  champion does not have without it: "voice", "recall", as the files call it */
export type FilterName = "of" | "theme" | "rarity" | "patch" | "own";

/** those that are chosen from a list; the other one has chips */
export type ChoiceName = Exclude<FilterName, "own">;

/** what each list can be narrowed down by, as the address names it */
export const FILTERS: Record<Kind, readonly FilterName[]> = {
  skins: ["of", "theme", "rarity", "patch", "own"],
  lines: [],
  icons: ["patch"],
  emotes: ["of", "patch"],
  wards: ["patch"],
  banners: [],
  trophies: [],
  finishers: [],
};

/** the picked ids of each filter: one of them has to fit */
export type Filters = Partial<Record<FilterName, string[]>>;

/** reads and writes the page's address */
export const { read: placeInAddress, write: addressOf } = createListAddress<Kind, FilterName>({
  view: "skins",
  lists: KINDS,
  parameters: PARAMETERS,
  filters: FILTERS,
  parts: { skins: ["chroma", "form"] },
});
