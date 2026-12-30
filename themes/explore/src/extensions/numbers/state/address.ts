// What the page shows, and its address: ?view=numbers for all champions, &show=items for all items,
// &champion=ahri or &item=3078 for one of them, &mode=ARAM for a game mode, and what a champion is
// worked out with: &level=11&items=3089,3157&ap=40. With &since=14.1 the page also says what is
// different from that patch. &show=history is what every patch changed about one of them: &of=q only
// about an ability (or stats), and &number=q.cooldown&rank=1 is the number whose line shows.

/** the lists there are, and what the address calls one of each */
export const PARAMETERS = {
  champions: "champion",
  items: "item",
  runes: "rune",
  augments: "augment",
  units: "unit",
} as const;

export type Kind = keyof typeof PARAMETERS;

export const KINDS = Object.keys(PARAMETERS) as Kind[];

/** the pages there are of one champion or thing: "" has its numbers */
export type Page = "" | "history";

/** what the visitor picked */
export interface Picks {
  kind: Kind;
  /** a champion's name in the files or the id of another thing, "" for all of the kind */
  key: string;
  /** Riot's code of a game mode, "" for the usual one */
  mode: string;
  /** the older patch to compare with, "14.1", "" for none */
  since: string;
  page: Page;
  /** the part its history is narrowed down to: an ability's key or "stats", "" for all */
  part: string;
  /** the number whose line shows, "" for the one that changed most */
  number: string;
  /** the rank the line is of, 0 for the highest */
  rank: number;
}

/** nothing picked on a history yet */
const WHOLE_HISTORY = { part: "", number: "", rank: 0 };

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

const HISTORY = "history";
const PATCH = /^\d+\.\d+$/;
const PART = /^(?:stats|[pqwer])$/;

/** the picks in the page's address */
export function picksInAddress(): Picks {
  const params = new URLSearchParams(location.search);
  const kind =
    KINDS.find((one) => params.has(PARAMETERS[one])) ??
    KINDS.find((one) => one === params.get("show")) ??
    "champions";
  const key = (params.get(PARAMETERS[kind]) ?? "").toLowerCase();
  const since = params.get("since") ?? "";
  const part = params.get("of") ?? "";
  return {
    kind,
    key,
    mode: params.get("mode") ?? "",
    since: PATCH.test(since) ? since : "",
    page: kind !== "units" && key !== "" && params.get("show") === HISTORY ? HISTORY : "",
    part: kind === "champions" && PART.test(part) ? part : "",
    number: params.get("number") ?? "",
    rank: Math.max(Number.parseInt(params.get("rank") ?? "", 10) || 0, 0),
  };
}

/** the picks of another page: from one champion to the next, both show their history or their numbers */
export const picksFrom = (before: Picks, to: Partial<Picks>): Picks => ({
  ...before,
  ...WHOLE_HISTORY,
  key: "",
  page: to.key && (to.kind ?? before.kind) === before.kind ? before.page : "",
  ...to,
});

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
  const { kind = "champions", key, mode, since, page } = picks;
  const params = new URLSearchParams({ view: "numbers" });

  if (key) {
    params.set(PARAMETERS[kind], key);
  } else if (kind !== "champions") {
    params.set("show", kind);
  }
  if (kind === "units") {
    return `?${params}`;
  }
  if (mode) {
    params.set("mode", mode);
  }
  if (since) {
    params.set("since", since);
  }
  if (key && page) {
    params.set("show", page);
    for (const [name, value] of Object.entries({
      of: picks.part,
      number: picks.number,
      rank: picks.rank,
    })) {
      if (value) {
        params.set(name, String(value));
      }
    }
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

/** a champion that a game mode has of its own: "jade_ahri" */
export const isCopy = (key: string): boolean => key.includes("_");
