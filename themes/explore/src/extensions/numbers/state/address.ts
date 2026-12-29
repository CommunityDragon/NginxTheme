// What the page shows, and its address: ?view=numbers for all champions, &show=items for all items,
// &champion=ahri or &item=3078 for one of them, &mode=ARAM for a game mode, and what a champion is
// worked out with: &level=11&items=3089,3157&ap=40. With &since=14.1 the page also says what is
// different from that patch.

/** the lists there are, and what the address calls one of each */
export const PARAMETERS = {
  champions: "champion",
  items: "item",
  runes: "rune",
  augments: "augment",
} as const;

export type Kind = keyof typeof PARAMETERS;

export const KINDS = Object.keys(PARAMETERS) as Kind[];

/** what the visitor picked */
export interface Picks {
  kind: Kind;
  /** a champion's name in the files or the id of another thing, "" for all of the kind */
  key: string;
  /** Riot's code of a game mode, "" for the usual one */
  mode: string;
  /** the older patch to compare with, "14.1", "" for none */
  since: string;
}

/** what a champion is worked out with */
export interface Build {
  level: number;
  /** ids, up to SLOTS of them */
  items: number[];
  /** what runes, buffs and passives add */
  abilityPower: number;
  attackDamage: number;
}

export const MAX_LEVEL = 18;
export const SLOTS = 6;
export const NO_BUILD: Build = { level: 1, items: [], abilityPower: 0, attackDamage: 0 };

const PATCH = /^\d+\.\d+$/;

/** the picks in the page's address */
export function picksInAddress(): Picks {
  const params = new URLSearchParams(location.search);
  const kind =
    KINDS.find((one) => params.has(PARAMETERS[one])) ??
    KINDS.find((one) => one === params.get("show")) ??
    "champions";
  const since = params.get("since") ?? "";
  return {
    kind,
    key: (params.get(PARAMETERS[kind]) ?? "").toLowerCase(),
    mode: params.get("mode") ?? "",
    since: PATCH.test(since) ? since : "",
  };
}

const within = (value: number, least: number, most: number) =>
  Number.isFinite(value) ? Math.min(Math.max(value, least), most) : least;

/** more than any champion can have */
const MOST_EXTRA = 9999;

/** the build in the page's address */
export function buildInAddress(): Build {
  const params = new URLSearchParams(location.search);
  const numberOf = (name: string) => Number.parseInt(params.get(name) ?? "", 10);
  return {
    level: within(numberOf("level"), 1, MAX_LEVEL),
    items: (params.get("items") ?? "")
      .split(",")
      .map((id) => Number.parseInt(id, 10))
      .filter((id) => id > 0)
      .slice(0, SLOTS),
    abilityPower: within(numberOf("ap"), 0, MOST_EXTRA),
    attackDamage: within(numberOf("ad"), 0, MOST_EXTRA),
  };
}

/** the address of the picks on this page's folder, without the site */
export function addressOf(picks: Partial<Picks>, build = NO_BUILD) {
  const { kind = "champions", key, mode, since } = picks;
  const params = new URLSearchParams({ view: "numbers" });

  if (key) {
    params.set(PARAMETERS[kind], key);
  } else if (kind !== "champions") {
    params.set("show", kind);
  }
  if (mode) {
    params.set("mode", mode);
  }
  if (since) {
    params.set("since", since);
  }

  if (build.level !== NO_BUILD.level) {
    params.set("level", String(build.level));
  }
  if (build.items.length > 0) {
    params.set("items", build.items.join(","));
  }
  if (build.abilityPower > 0) {
    params.set("ap", String(build.abilityPower));
  }
  if (build.attackDamage > 0) {
    params.set("ad", String(build.attackDamage));
  }
  return `?${params.toString().replaceAll("%2C", ",")}`;
}
