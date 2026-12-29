// What the page shows, and its address: ?view=fighters for all fighters, &show=skins for all skins,
// &show=collectibles for some of everything else and &show=stickers for all stickers. &fighter=ahri, &skin=…,
// &sticker=… and so on is one of them; with a fighter, &move=foxfire_blast is a move that is open and
// &video=dS1 the picked one of all videos. The filters stand beside it: &of=ahri,vi&rarity=epic&q=heart.
import type { ListPicks, ListPlace } from "../../../lib/list-pages.ts";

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

const THING_KINDS = Object.keys(PARAMETERS) as ThingKind[];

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

export type Picks = ListPicks<Kind>;

/** a list with its filters, or one thing: what the address says */
export type Place = ListPlace<Kind, Filters>;

/** what can be open on a fighter's page */
const PARTS = ["move", "video"] as const;

/** "move:foxfire_blast" */
export const partOf = (name: (typeof PARTS)[number], id: string) => `${name}:${id}`;

/** the place in the page's address */
export function placeInAddress(): Place {
  const params = new URLSearchParams(location.search);
  const listed = KINDS.find((one) => one !== "fuses" && one === params.get("show"));
  const kind = THING_KINDS.find((one) => params.has(PARAMETERS[one])) ?? listed ?? "fighters";

  const filters: Filters = {};
  for (const name of FILTERS[kind]) {
    const ids = (params.get(name) ?? "").split(",").filter(Boolean);
    if (ids.length > 0) {
      filters[name] = ids;
    }
  }
  const open = PARTS.find((one) => kind === "fighters" && params.get(one));
  return {
    kind,
    key: kind === "collectibles" ? "" : (params.get(PARAMETERS[kind]) ?? ""),
    filters,
    text: params.get("q") ?? "",
    part: open ? partOf(open, params.get(open) ?? "") : "",
  };
}

/** the address of a place on this page's folder, without the site */
export function addressOf({ kind, key, filters, text, part }: Picks & Partial<Place>) {
  const params = new URLSearchParams({ view: "fighters" });
  if (key && kind !== "collectibles") {
    params.set(PARAMETERS[kind], key);
  } else if (tabOf(kind) !== "fighters") {
    params.set("show", kind);
  }
  if (key && part) {
    const [name, id] = part.split(":");
    params.set(name, id);
  }

  for (const name of FILTERS[kind]) {
    const ids = filters?.[name] ?? [];
    if (ids.length > 0) {
      params.set(name, ids.join(","));
    }
  }
  if (text) {
    params.set("q", text);
  }
  return `?${params}`.replaceAll("%2C", ",");
}
