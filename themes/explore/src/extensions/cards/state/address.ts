// What the page shows, and its address: ?view=cards for all cards, &show=relics for all relics, and
// &card=01DE012, &champion=Garen, &relic=R0006, &power=…, &item=… or &adventure=… for one of them.
// &show=collection has some of everything else players collect, &show=guardians all guardians, and
// &guardian=…, &board=…, &cardback=…, &emote=… or &icon=… is one of those. The filters stand beside it:
// &region=Demacia,Ionia&cost=1,2&q=elite. &star=4 is a picked star of a champion.
import { addressWords } from "../../../lib/page-address.ts";

/** the kinds of things there are, and what the address calls one of each, as cdragon/names does */
export const PARAMETERS = {
  cards: "card",
  champions: "champion",
  relics: "relic",
  powers: "power",
  items: "item",
  adventures: "adventure",
  guardians: "guardian",
  boards: "board",
  cardbacks: "cardback",
  emotes: "emote",
  icons: "icon",
} as const;

export type ThingKind = keyof typeof PARAMETERS;

const THING_KINDS = Object.keys(PARAMETERS) as ThingKind[];

/** what players collect besides cards, in the order of the page */
export const COLLECTIBLES = [
  "guardians",
  "boards",
  "cardbacks",
  "emotes",
  "icons",
] as const satisfies ThingKind[];

export type CollectibleKind = (typeof COLLECTIBLES)[number];

/** a list: of the things of a kind, or some of every collectible */
export type Kind = ThingKind | "collection";

/** the lists that the row on top names */
export const TABS = [
  "cards",
  "champions",
  "relics",
  "powers",
  "items",
  "adventures",
  "collection",
] as const satisfies Kind[];

/** in the order they lie beside each other */
export const KINDS: Kind[] = [...TABS, ...COLLECTIBLES];

export const isCollectible = (kind: string): kind is CollectibleKind =>
  COLLECTIBLES.some((one) => one === kind);

/** the name on top that a kind belongs to */
export const tabOf = (kind: Kind): Kind => (isCollectible(kind) ? "collection" : kind);

/** whether two lists have the same filters, which stay on the way from one to the other */
export const areAlike = (one: Kind, other: Kind) => tabOf(one) === tabOf(other);

/** what each list can be narrowed down by, as the address names it */
export const FILTERS = {
  cards: ["region", "cost", "type", "rarity", "set", "keyword"],
  champions: ["region", "style", "difficulty"],
  relics: ["rarity"],
  powers: ["source", "rarity"],
  items: ["rarity"],
  adventures: ["region", "stars"],
  collection: ["rarity", "collection", "store", "legacy"],
  guardians: ["rarity", "collection", "store", "legacy"],
  boards: ["rarity", "collection", "store", "legacy"],
  cardbacks: ["rarity", "collection", "store", "legacy"],
  emotes: ["rarity", "store", "legacy"],
  icons: ["region", "legacy"],
} as const satisfies Record<Kind, readonly string[]>;

export type FilterName = (typeof FILTERS)[Kind][number];

/** the picked ids of each filter: one of them has to fit */
export type Filters = Partial<Record<FilterName, string[]>>;

/** which page shows */
export interface Picks {
  kind: Kind;
  /** its id in the files, "" for all of the kind */
  key: string;
}

/** a list with its filters, or one thing: what the address says */
export interface Place extends Picks {
  filters: Filters;
  /** what is typed in the filter */
  text: string;
  /** the node of the picked star on a champion's page, 0 for none */
  star: number;
}

const NAMES: Record<Kind, readonly FilterName[]> = FILTERS;

/** the place in the page's address */
export function placeInAddress(): Place {
  const params = addressWords();
  const kind =
    THING_KINDS.find((one) => params.has(PARAMETERS[one])) ??
    KINDS.find((one) => one === params.get("show")) ??
    "cards";

  const filters: Filters = {};
  for (const name of NAMES[kind]) {
    const ids = (params.get(name) ?? "").split(",").filter(Boolean);
    if (ids.length > 0) {
      filters[name] = ids;
    }
  }
  return {
    kind,
    key: (kind !== "collection" && params.get(PARAMETERS[kind])) || "",
    filters,
    text: params.get("q") ?? "",
    star: Number(params.get("star")) || 0,
  };
}

/** the address of a place on this page's folder, without the site */
export function addressOf({ kind, key, filters, text, star }: Picks & Partial<Place>) {
  const params = new URLSearchParams({ view: "cards" });
  if (key && kind !== "collection") {
    params.set(PARAMETERS[kind], key);
  } else if (kind !== "cards") {
    params.set("show", kind);
  }
  for (const name of NAMES[kind]) {
    const ids = filters?.[name] ?? [];
    if (ids.length > 0) {
      params.set(name, ids.join(","));
    }
  }
  if (text) {
    params.set("q", text);
  }
  if (star && kind === "champions" && key) {
    params.set("star", String(star));
  }
  return `?${params}`.replaceAll("%2C", ",");
}
