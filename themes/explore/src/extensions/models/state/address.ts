// What the page shows, and its address: ?view=models for the first list of a game's 3D models, &show=legends
// for another one, and &model=elise19 for one model. &colour=ak_oni_v1 is the colour it is in, and the
// animation the visitor picked is in the hash, as the viewer of League's champions has it:
// #clip=AS_EliseIonicSparkRun1. &of=ak are the skins of one gun, &q=ahri is what is typed in the filter.

import { createListAddress } from "../../../lib/list-address.ts";
import type { ListPlace } from "../../../lib/list-pages.ts";
import { addressWords, pageAddress } from "../../../lib/page-address.ts";
import type { ModelList } from "./games.ts";

/** a list of the game, or one of its models, which all lists have in one file: "models" */
export type Kind = string;

export const PARAMETERS = { models: "model" } as const;

/** a heading of the list: a gun, a fighter */
export type FilterName = "of";

export type Filters = Partial<Record<FilterName, string[]>>;

/** what is picked on the page of a model */
export interface Look {
  /** "" for the one it comes in */
  colour: string;
  /** the name of the animation, "" for the one it starts with */
  clip: string;
}

const BETWEEN = "\n";

/** both as one word, which the page keeps (lib/list-pages) */
export const partOf = ({ colour, clip }: Look) => (colour ? clip + BETWEEN + colour : clip);

export function lookIn(part: string): Look {
  const [clip, colour = ""] = part.split(BETWEEN);
  return { colour, clip };
}

/** the animation that the hash of an address asks for */
export const clipIn = (hash: string) =>
  new URLSearchParams(hash.replace(/^#/, "")).get("clip") ?? "";

/** what the lists of a game can be narrowed down by */
export type FilterList = Pick<ModelList, "id" | "filter">;

/** the address of the pages of a game with these lists */
export function createModelAddress(lists: readonly FilterList[]) {
  const ids = lists.map(({ id }) => id);
  const kinds: Kind[] = [...ids, "models"];
  const BY_HEADING: readonly FilterName[] = ["of"];
  const filters: Record<Kind, readonly FilterName[]> = Object.fromEntries(
    lists.map(({ id, filter }) => [id, filter ? BY_HEADING : []]),
  );
  // a model keeps those of the list it was found in, for the way back
  filters.models = lists.some(({ filter }) => filter) ? BY_HEADING : [];

  const address = createListAddress<Kind, FilterName>({
    view: "models",
    lists: ids,
    parameters: PARAMETERS,
    filters,
  });

  return {
    kinds,
    filters,
    /** the place in the page's address */
    read(): ListPlace<Kind, Filters> {
      const place = address.read();
      const clip = clipIn(pageAddress.now().hash);
      const colour = addressWords().get("colour") ?? "";
      return { ...place, part: place.key && partOf({ colour, clip }) };
    },
    /** its address on this page's folder, without the site */
    write({ part, ...place }: ListPlace<Kind, Filters>) {
      const { colour, clip } = lookIn(place.key && part);
      const query = colour ? `&${new URLSearchParams({ colour })}` : "";
      const hash = clip ? `#${new URLSearchParams({ clip })}` : "";
      return address.write(place) + query + hash;
    },
    /** the typed text stays from a list to its models and back */
    isAlike: (one: Kind, other: Kind) => one === other || one === "models" || other === "models",
  };
}
