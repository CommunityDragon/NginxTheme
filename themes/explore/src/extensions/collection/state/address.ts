// What the page shows, and its address: ?view=collection for all little legends, and &show=arenas, &show=booms
// and so on for the other lists. &legend=chibiahri_base_classic is one of them, by its key without the level, and
// &stars=2 the picked level. The filters stand beside it: &of=species_ahri&rarity=mythic&feature=transformation&q=ahri.
import { createListAddress } from "../../../lib/list-address.ts";
import { COLLECTION, type CollectionKind } from "../../../lib/tft-collection.ts";

export type Kind = CollectionKind;

/** in the order they lie beside each other */
export const KINDS = Object.keys(COLLECTION) as Kind[];

/** `of` is the species of a legend, or the group that the game has an arena in */
export type FilterName = "of" | "rarity" | "feature";

const ALL: readonly FilterName[] = ["of", "rarity", "feature"];

/** every list can have them all: the files say which of them have something to choose from */
export const FILTERS: Record<Kind, readonly FilterName[]> = {
  legends: ALL,
  arenas: ALL,
  booms: ALL,
  portals: ALL,
  emotes: ALL,
  icons: ALL,
};

/** the picked ids of each filter: one of them has to fit */
export type Filters = Partial<Record<FilterName, string[]>>;

/** the level of a legend or a boom */
export const STARS = "stars";

/** reads and writes the page's address */
export const { read: placeInAddress, write: addressOf } = createListAddress<Kind, FilterName>({
  view: "collection",
  lists: KINDS,
  parameters: COLLECTION,
  filters: FILTERS,
  parts: { legends: [STARS], booms: [STARS] },
});
