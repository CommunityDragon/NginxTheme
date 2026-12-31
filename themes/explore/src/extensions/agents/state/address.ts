// What the page shows, and its address: ?view=agents for all agents, &show=skins for all skins,
// &show=collection for some of everything players collect and &show=cards for all player cards.
// &agent=wushu, &skin=…, &card=…, &pass=… and so on is one of them; with an agent, &ability=Q is one that is looked
// for, and with a skin, &colour=ak_oni_v1 the picked one. The filters of the skins stand beside it:
// &of=ak&line=theme_oni,theme_oni2&q=kumo.
//
// &show=missions has the missions of every week. Three more pages are about the numbers of a match: &show=numbers has all weapons in a table (&sort=-fireRate) or a few
// side by side (&as=side&compare=ak,carbine), &show=rules the rules, and &show=patches what every version changed,
// one of which is &patch=13.06.00.5590001.
import { VALORANT_KINDS } from "../../../lib/kind-words.ts";
import { createListAddress } from "../../../lib/list-address.ts";

/** the kinds of things there are, and what the address calls one of each */
export const PARAMETERS = VALORANT_KINDS;

export type ThingKind = keyof typeof PARAMETERS;

/** the pages that are no lists of things, which stand among the lists */
const SHEETS = ["numbers", "rules", "patches", "missions"] as const;

export type Sheet = (typeof SHEETS)[number];

/** the names on top, each with the lists that are under it */
export const TABS = {
  agents: [],
  skins: ["weapons", "numbers", "themes", "bundles"],
  collection: ["passes", "cards", "sprays", "buddies", "titles", "borders", "flex"],
  world: [
    "maps",
    "modes",
    "rules",
    "ranks",
    "seasons",
    "events",
    "missions",
    "shields",
    "currencies",
    "patches",
  ],
} as const satisfies Record<string, readonly (ThingKind | Sheet)[]>;

export type Tab = keyof typeof TABS;

/** a list: of the things of a kind, or some of each kind under a name; or a page about numbers */
export type Kind = ThingKind | Sheet | "collection" | "world";

const TAB_NAMES = Object.keys(TABS) as Tab[];

/** in the order they lie beside each other */
export const KINDS: Kind[] = TAB_NAMES.flatMap((tab) => [tab, ...TABS[tab]]);

/** whether a list has some of each kind */
export const isOverview = (kind: Kind): kind is "collection" | "world" =>
  kind === "collection" || kind === "world";

export const isSheet = (kind: Kind): kind is Sheet => SHEETS.some((sheet) => sheet === kind);

/** the kinds of things under a name on top */
export const kindsUnder = (tab: Tab): ThingKind[] =>
  TABS[tab].filter((kind): kind is Exclude<typeof kind, Sheet> => !isSheet(kind));

/** the name on top that a kind belongs to */
export const tabOf = (kind: Kind): Tab =>
  TAB_NAMES.find((tab) => tab === kind || TABS[tab].some((one) => one === kind)) ?? "agents";

/** what leaves something out of a list: `of` is the weapon of a skin, `line` its theme. Those are the words of the
 *  pages of one */
const NARROWING = ["of", "line"] as const;

export type Narrowing = (typeof NARROWING)[number];

/** the others say how the weapons' numbers are shown */
export type FilterName = Narrowing | "sort" | "as" | "compare";

const NONE: readonly FilterName[] = [];

/** what each list can be narrowed down by, and what is picked on a page of numbers, as the address names it */
export const FILTERS = {
  ...(Object.fromEntries(KINDS.map((kind) => [kind, NONE])) as Record<Kind, readonly FilterName[]>),
  skins: ["of", "line"] as readonly FilterName[],
  numbers: ["sort", "as", "compare"] as readonly FilterName[],
};

/** the filters that leave something out of a list */
export const narrowingOf = (kind: Kind): Narrowing[] =>
  NARROWING.filter((name) => FILTERS[kind].includes(name));

/** the picked ids of each filter: one of them has to fit */
export type Filters = Partial<Record<FilterName, string[]>>;

/** reads and writes the page's address */
export const { read: placeInAddress, write: addressOf } = createListAddress<Kind, FilterName>({
  view: "agents",
  lists: KINDS,
  parameters: { ...PARAMETERS, patches: "patch" },
  filters: FILTERS,
  parts: { agents: ["ability"], skins: ["colour"] },
});
