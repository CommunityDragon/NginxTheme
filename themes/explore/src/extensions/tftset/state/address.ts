// What the page shows, and its address: ?view=tftset for all champions, &show=traits for all traits, and
// &champion=elise, &trait=arcanist, &item=deathblade or &augment=worththewait for one of them. &stars=2
// is for a champion's numbers, and for those of all champions: in a table with &as=table&sort=-health, or
// a few of them side by side with &as=side&compare=elise,vi (lib/number-pages.ts).
// &show=shop&champion=elise is the shop with the champion to look for, and what with (state/roll.ts).
// &stat=health narrows the items down, &tier=gold the augments, and &q= any list.
import { addTable, NO_TABLE, type TablePicks } from "../../../lib/number-pages.ts";
import { type Roll, rollParams } from "./roll.ts";

/** the lists there are, and what the address calls one of each */
export const PARAMETERS = {
  champions: "champion",
  traits: "trait",
  items: "item",
  augments: "augment",
} as const;

export type ListKind = keyof typeof PARAMETERS;

export const LIST_KINDS = Object.keys(PARAMETERS) as ListKind[];

/** a list, or what a match has for everybody */
export type Kind = ListKind | "shop";

export const KINDS: Kind[] = [...LIST_KINDS, "shop"];

/** what the visitor picked */
export interface Picks {
  kind: Kind;
  /** its key in the files, "" for all of the kind; in the shop the champion to look for */
  key: string;
}

/** a page that others come up over in a sheet: a list, or the shop, whichever champion is looked for */
export const isList = ({ kind, key }: Picks) => kind === "shop" || key === "";

/** what the address calls the filter of a list, besides the text */
const FILTERS: Partial<Record<Kind, string>> = { items: "stat", augments: "tier" };

/** the list a page's key is from */
export const listOf = (kind: Kind): ListKind => (kind === "shop" ? "champions" : kind);

/** whether both are the same page: the shop stays, whichever champion is looked for */
export const isSamePage = (one: Picks, other: Picks) =>
  one.kind === other.kind && (one.kind === "shop" || one.key === other.key);

/** of every champion; state/fourth-star.ts knows who can get one more */
export const MOST_STARS = 3;

/** the picks in the page's address */
export function picksInAddress(): Picks {
  const params = new URLSearchParams(location.search);
  const shown = params.get("show");
  const kind =
    shown === "shop"
      ? shown
      : (LIST_KINDS.find((one) => params.has(PARAMETERS[one])) ??
        LIST_KINDS.find((one) => one === shown) ??
        "champions");
  return { kind, key: (params.get(PARAMETERS[listOf(kind)]) ?? "").toLowerCase() };
}

/** 1 to 3, or 4: a champion without a fourth star shows with three */
export function starsInAddress() {
  const stars = Number(new URLSearchParams(location.search).get("stars"));
  return stars >= 1 && stars <= MOST_STARS + 1 ? Math.round(stars) : 1;
}

/** what the list is narrowed down to, "" for all */
export const onlyInAddress = (kind: Kind) =>
  new URLSearchParams(location.search).get(FILTERS[kind] ?? "") ?? "";

/** what a page has besides its picks */
interface Settings {
  /** the stat or the tier that the list is narrowed down to */
  only?: string;
  /** of a champion, or of all in a table */
  stars?: number;
  /** how the list of champions shows */
  table?: TablePicks;
  /** in the shop */
  roll?: Roll;
}

/** the address of the picks on this page's folder, without the site */
export function addressOf({ kind, key }: Picks, settings: Settings = {}) {
  const { only, stars = 1, roll, table = NO_TABLE } = settings;
  const filter = FILTERS[kind];
  const params = new URLSearchParams({ view: "tftset" });

  if (kind === "shop" || (key === "" && kind !== "champions")) {
    params.set("show", kind);
  }
  if (key) {
    params.set(PARAMETERS[listOf(kind)], key);
  }
  if (kind === "champions") {
    addTable(params, key ? NO_TABLE : table);
    if (stars > 1 && (key || table.form !== "")) {
      params.set("stars", String(stars));
    }
  }
  if (filter && only) {
    params.set(filter, only);
  }
  if (kind === "shop" && roll) {
    for (const [name, value] of rollParams(roll)) {
      params.set(name, value);
    }
  }
  return `?${params.toString().replaceAll("%2C", ",")}`;
}
