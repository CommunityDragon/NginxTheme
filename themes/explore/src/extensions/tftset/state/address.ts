// What the page shows, and its address: ?view=tftset for all champions, &show=traits for all traits, and
// &champion=elise, &trait=arcanist, &item=deathblade or &augment=worththewait for one of them. &stars=2
// is for a champion's numbers.

/** the lists there are, and what the address calls one of each */
export const PARAMETERS = {
  champions: "champion",
  traits: "trait",
  items: "item",
  augments: "augment",
} as const;

export type Kind = keyof typeof PARAMETERS;

export const KINDS = Object.keys(PARAMETERS) as Kind[];

/** what the visitor picked */
export interface Picks {
  kind: Kind;
  /** its key in the files, "" for all of the kind */
  key: string;
}

export const MOST_STARS = 3;

/** the picks in the page's address */
export function picksInAddress(): Picks {
  const params = new URLSearchParams(location.search);
  const kind =
    KINDS.find((one) => params.has(PARAMETERS[one])) ??
    KINDS.find((one) => one === params.get("show")) ??
    "champions";
  return { kind, key: (params.get(PARAMETERS[kind]) ?? "").toLowerCase() };
}

/** 1 to 3 */
export function starsInAddress() {
  const stars = Number(new URLSearchParams(location.search).get("stars"));
  return stars >= 1 && stars <= MOST_STARS ? Math.round(stars) : 1;
}

/** the address of the picks on this page's folder, without the site */
export function addressOf({ kind, key }: Picks, stars = 1) {
  const params = new URLSearchParams({ view: "tftset" });
  if (key) {
    params.set(PARAMETERS[kind], key);
  } else if (kind !== "champions") {
    params.set("show", kind);
  }
  if (stars > 1) {
    params.set("stars", String(stars));
  }
  return `?${params}`;
}
