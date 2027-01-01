// What the page shows, and its address: ?view=numbers for all champions, &show=items for all items,
// &champion=ahri or &item=3078 for one of them, &mode=ARAM for a game mode, and what a champion is
// worked out with: &level=11&items=3089,3157&ap=40. With &since=14.1 the page also says what is
// different from that patch. &as=table has all champions or items in a table and &as=side a few of
// them side by side (lib/number-pages.ts), &only=tank, &lane=TOP and &map=11 narrow them down.
// &show=history is what every patch changed about one of them: &of=q only about an ability (or
// stats), and &number=q.cooldown&rank=1 is the number whose line shows.

import { addTable, NO_TABLE, type TablePicks, tableIn } from "../../../lib/number-pages.ts";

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
  /** how the list shows */
  table: TablePicks;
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
    table: tableIn(params),
    part: kind === "champions" && PART.test(part) ? part : "",
    number: params.get("number") ?? "",
    rank: Math.max(Number.parseInt(params.get("rank") ?? "", 10) || 0, 0),
  };
}

/** units have names of their own for the game modes */
const hasSameModes = (one: Kind, other: Kind) => (one === "units") === (other === "units");

/** the picks of another page: from one champion to the next, both show their history or their numbers */
export const picksFrom = (before: Picks, to: Partial<Picks>): Picks => ({
  ...before,
  mode: hasSameModes(before.kind, to.kind ?? before.kind) ? before.mode : "",
  ...WHOLE_HISTORY,
  key: "",
  page: to.key && (to.kind ?? before.kind) === before.kind ? before.page : "",
  table:
    (to.kind ?? before.kind) === before.kind
      ? before.table
      : { ...NO_TABLE, form: before.table.form },
  ...to,
});

/** the lists whose things have numbers to compare */
const WITH_TABLE: Kind[] = ["champions", "items"];

export const hasTable = (kind: Kind) => WITH_TABLE.includes(kind);

/** what a list is narrowed down to, "" for all */
export interface Chips {
  /** a role of the champions, a stat of the items or a kind of units */
  only: string;
  lane: string;
  /** the id of a map that has the units */
  map: string;
}

export const NO_CHIPS: Chips = { only: "", lane: "", map: "" };

/** the chips in the page's address */
export function chipsInAddress(): Chips {
  const params = new URLSearchParams(location.search);
  return {
    only: params.get("only") ?? "",
    lane: params.get("lane") ?? "",
    map: params.get("map") ?? "",
  };
}

const within = (value: number, least: number, most: number) =>
  Number.isFinite(value) ? Math.min(Math.max(value, least), most) : least;

/** more than any champion can have */
const MOST_EXTRA = 99999;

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
export function addressOf(picks: Partial<Picks & Chips>, build = NO_BUILD) {
  const { kind = "champions", key, mode, since } = picks;
  const params = new URLSearchParams({ view: "numbers" });

  if (key) {
    params.set(PARAMETERS[kind], key);
  } else if (kind !== "champions") {
    params.set("show", kind);
  }
  addKnown(params, { mode, since: kind === "units" ? "" : since });
  if (key) {
    addHistory(params, picks);
  } else {
    addList(params, picks);
  }

  addKnown(params, {
    level: build.level === NO_BUILD.level ? 0 : build.level,
    items: build.items.join(","),
    ap: build.abilityPower,
    ad: build.attackDamage,
  });
  return `?${params.toString().replaceAll("%2C", ",")}`;
}

/** adds what is not empty and not 0 */
function addKnown(params: URLSearchParams, values: Record<string, string | number | undefined>) {
  for (const [name, value] of Object.entries(values)) {
    if (value) {
      params.set(name, String(value));
    }
  }
}

function addHistory(params: URLSearchParams, { page, part, number, rank }: Partial<Picks>) {
  if (page) {
    addKnown(params, { show: page, of: part, number, rank });
  }
}

function addList(params: URLSearchParams, picks: Partial<Picks & Chips>) {
  const { kind = "champions", table = NO_TABLE, only, lane, map } = picks;
  if (hasTable(kind)) {
    addTable(params, table);
  }
  addKnown(params, { only, lane, map });
}

/** a champion that a game mode has of its own: "jade_ahri" */
export const isCopy = (key: string): boolean => key.includes("_");
