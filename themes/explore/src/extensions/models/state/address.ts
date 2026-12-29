// What the page shows, and its address: ?view=models for the champions of Teamfight Tactics in 3D,
// &show=legends for another list, and &model=elise19 for one model, with the animation the visitor picked in
// the hash, as the viewer of League's champions has it: #clip=AS_EliseIonicSparkRun1. &q=ahri is what is
// typed in the filter.
import { createListAddress } from "../../../lib/list-address.ts";
import type { ListPlace } from "../../../lib/list-pages.ts";

/** the lists, in the order they lie beside each other */
export const LISTS = ["champions", "monsters", "legends", "arenas"] as const;

export type ListName = (typeof LISTS)[number];

/** a list, or one of the models, which all lists have in one file */
export type Kind = ListName | "models";

export const KINDS: Kind[] = [...LISTS, "models"];

export const PARAMETERS = { models: "model" } as const;

/** only the typed text narrows a list down */
type FilterName = never;

export type Filters = Partial<Record<FilterName, string[]>>;

const NONE: readonly FilterName[] = [];

export const FILTERS = Object.fromEntries(KINDS.map((kind) => [kind, NONE])) as Record<
  Kind,
  readonly FilterName[]
>;

const address = createListAddress<Kind, FilterName>({
  view: "models",
  lists: LISTS,
  parameters: PARAMETERS,
  filters: FILTERS,
});

/** the place in the page's address; its part is the name of the clip */
export function placeInAddress(): ListPlace<Kind, Filters> {
  const place = address.read();
  const clip = new URLSearchParams(location.hash.replace(/^#/, "")).get("clip");
  return { ...place, part: (place.key && clip) || "" };
}

/** its address on this page's folder, without the site */
export function addressOf({ part, ...place }: ListPlace<Kind, Filters>) {
  const hash = place.key && part ? `#${new URLSearchParams({ clip: part })}` : "";
  return address.write(place) + hash;
}

/** the typed text stays from a list to its models and back */
export const isAlike = (one: Kind, other: Kind) =>
  one === other || one === "models" || other === "models";
