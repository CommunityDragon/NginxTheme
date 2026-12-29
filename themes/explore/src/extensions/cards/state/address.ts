// What the page shows, and its address: ?view=cards for all cards, &show=relics for all relics, and
// &card=01DE012, &champion=Garen, &relic=R0006, &power=…, &item=… or &adventure=… for one of them. The
// filters stand beside it: &region=Demacia,Ionia&cost=1,2&q=elite. &star=4 is a picked star of a champion.

/** the lists there are, and what the address calls one of each */
export const PARAMETERS = {
  cards: "card",
  champions: "champion",
  relics: "relic",
  powers: "power",
  items: "item",
  adventures: "adventure",
} as const;

export type Kind = keyof typeof PARAMETERS;

export const KINDS = Object.keys(PARAMETERS) as Kind[];

/** what each list can be narrowed down by, as the address names it */
export const FILTERS = {
  cards: ["region", "cost", "type", "rarity", "set", "keyword"],
  champions: ["region", "style", "difficulty"],
  relics: ["rarity"],
  powers: ["source", "rarity"],
  items: ["rarity"],
  adventures: ["region", "stars"],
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
  const params = new URLSearchParams(location.search);
  const kind =
    KINDS.find((one) => params.has(PARAMETERS[one])) ??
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
    key: params.get(PARAMETERS[kind]) ?? "",
    filters,
    text: params.get("q") ?? "",
    star: Number(params.get("star")) || 0,
  };
}

/** the address of a place on this page's folder, without the site */
export function addressOf({ kind, key, filters, text, star }: Picks & Partial<Place>) {
  const params = new URLSearchParams({ view: "cards" });
  if (key) {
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
