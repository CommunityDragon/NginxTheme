// What the page shows, and its address: ?view=fighters for all fighters, &show=skins for all skins,
// &show=collectibles for some of everything else and &show=stickers for all stickers. &fighter=ahri, &skin=…,
// &sticker=… and so on is one of them; with a fighter, &move=foxfire_blast is a move that is open and
// &video=dS1 the picked one of all videos. The filters stand beside it: &of=ahri,vi&rarity=epic&q=heart.
import { createListAddress } from "../../../lib/list-address.ts";

/** the kinds of things there are, and what the address calls one of each, as cdragon/names does */
export const PARAMETERS = {
  fighters: "fighter",
  skins: "skin",
  taunts: "taunt",
  stickers: "sticker",
  cards: "card",
  titles: "title",
  avatar: "clothes",
  emotes: "emote",
  finishers: "finisher",
  stages: "stage",
  fuses: "fuse",
} as const;

export type ThingKind = keyof typeof PARAMETERS;

/** what players collect besides skins, in the order of the page */
export const COLLECTIBLES = [
  "stickers",
  "cards",
  "avatar",
  "titles",
  "taunts",
  "emotes",
  "finishers",
  "stages",
] as const satisfies ThingKind[];

/** a list: of the things of a kind, or some of every collectible */
export type Kind = ThingKind | "collectibles";

/** in the order they lie beside each other; the fuses are below the fighters, and have no list */
export const KINDS: Kind[] = ["fighters", "fuses", "skins", "collectibles", ...COLLECTIBLES];

/** the lists that the row on top names */
export const TABS = ["fighters", "skins", "collectibles"] as const;

export const isCollectible = (kind: Kind): kind is (typeof COLLECTIBLES)[number] =>
  COLLECTIBLES.some((one) => one === kind);

/** the name on top that a kind belongs to */
export function tabOf(kind: Kind): (typeof TABS)[number] {
  if (kind === "skins") {
    return kind;
  }
  return kind === "fighters" || kind === "fuses" ? "fighters" : "collectibles";
}

/** `of` is the fighter something belongs to, `part` where a piece of the avatar goes */
export type FilterName = "of" | "part" | "rarity";

/** what each list can be narrowed down by, as the address names it */
export const FILTERS: Record<Kind, readonly FilterName[]> = {
  fighters: [],
  fuses: [],
  skins: ["of", "rarity"],
  collectibles: ["of", "rarity"],
  taunts: ["of", "rarity"],
  stickers: ["of", "rarity"],
  cards: ["of", "rarity"],
  titles: ["of", "rarity"],
  avatar: ["of", "part", "rarity"],
  emotes: ["rarity"],
  finishers: ["rarity"],
  stages: ["rarity"],
};

/** the picked ids of each filter: one of them has to fit */
export type Filters = Partial<Record<FilterName, string[]>>;

/** the fuses are on the page of the fighters */
const LISTS = KINDS.filter((kind) => kind !== "fuses");

/** on a fighter's page a move can be open, or a video be picked */
const PARTS = { fighters: ["move", "video"] };

/** reads and writes the page's address */
export const { read: placeInAddress, write: addressOf } = createListAddress<Kind, FilterName>({
  view: "fighters",
  lists: LISTS,
  parameters: PARAMETERS,
  filters: FILTERS,
  parts: PARTS,
});
