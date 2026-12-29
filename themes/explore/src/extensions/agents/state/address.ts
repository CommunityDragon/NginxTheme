// What the page shows, and its address: ?view=agents for all agents, &show=skins for all skins,
// &show=collection for some of everything players collect and &show=cards for all player cards.
// &agent=wushu, &skin=…, &card=… and so on is one of them; with an agent, &ability=Q is one that is looked
// for, and with a skin, &colour=ak_oni_v1 the picked one. The filters of the skins stand beside it:
// &of=ak&line=theme_oni,theme_oni2&q=kumo.
import { createListAddress } from "../../../lib/list-address.ts";

/** the kinds of things there are, and what the address calls one of each, as cdragon/names does */
export const PARAMETERS = {
  agents: "agent",
  skins: "skin",
  weapons: "weapon",
  themes: "theme",
  cards: "card",
  sprays: "spray",
  buddies: "buddy",
  titles: "title",
  borders: "border",
  flex: "flex",
  maps: "map",
  modes: "mode",
  ranks: "rank",
  shields: "shield",
  currencies: "currency",
} as const;

export type ThingKind = keyof typeof PARAMETERS;

/** the names on top, each with the lists that are under it */
export const TABS = {
  agents: [],
  skins: ["weapons", "themes"],
  collection: ["cards", "sprays", "buddies", "titles", "borders", "flex"],
  world: ["maps", "modes", "ranks", "shields", "currencies"],
} as const satisfies Record<string, readonly ThingKind[]>;

export type Tab = keyof typeof TABS;

/** a list: of the things of a kind, or some of each kind under a name */
export type Kind = ThingKind | "collection" | "world";

const TAB_NAMES = Object.keys(TABS) as Tab[];

/** in the order they lie beside each other */
export const KINDS: Kind[] = TAB_NAMES.flatMap((tab) => [tab, ...TABS[tab]]);

/** whether a list has some of each kind */
export const isOverview = (kind: Kind): kind is "collection" | "world" =>
  kind === "collection" || kind === "world";

/** the name on top that a kind belongs to */
export const tabOf = (kind: Kind): Tab =>
  TAB_NAMES.find((tab) => tab === kind || TABS[tab].some((one) => one === kind)) ?? "agents";

/** `of` is the weapon of a skin, `line` its theme: those are the words of the pages of one */
export type FilterName = "of" | "line";

const NONE: readonly FilterName[] = [];

/** what each list can be narrowed down by, as the address names it */
export const FILTERS = {
  ...(Object.fromEntries(KINDS.map((kind) => [kind, NONE])) as Record<Kind, readonly FilterName[]>),
  skins: ["of", "line"] as readonly FilterName[],
};

/** the picked ids of each filter: one of them has to fit */
export type Filters = Partial<Record<FilterName, string[]>>;

/** reads and writes the page's address */
export const { read: placeInAddress, write: addressOf } = createListAddress<Kind, FilterName>({
  view: "agents",
  lists: KINDS,
  parameters: PARAMETERS,
  filters: FILTERS,
  parts: { agents: ["ability"], skins: ["colour"] },
});
