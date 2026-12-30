// The things of the lists as the page shows them (state/library.ts makes them of the files): a legend and a boom
// have three levels, which the files list one by one.
import type { ListedIn } from "../../../lib/list-state.ts";
import type { Collectible, CollectionKind, Named } from "../../../lib/tft-collection.ts";

/** a thing with all of its levels */
export interface Look {
  /** the key without the level: "chibiahri_base_classic" */
  id: string;
  name: string;
  /** "standard" is nothing special */
  rarity: string;
  /** its features */
  tags: Named[];
  /** the species of a legend, the group of an arena */
  family: (Named & { id: number }) | undefined;
  /** the game's number for the first level; what came later has a higher one */
  number: number;
  /** the lowest first; most things have only one */
  levels: Collectible[];
}

/** the files, by their names */
export type Lists = Record<CollectionKind, Look[]>;

export type Listed = ListedIn<Lists>;

/** the rarities that the page knows by name, the rarest first; one that is new comes after them */
export const RARITIES = ["exalted", "prestige", "mythic", "legendary", "standard"];
