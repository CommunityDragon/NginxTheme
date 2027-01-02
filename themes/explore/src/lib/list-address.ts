// The address of a view with lists of things and a page for each: ?view=fighters is its first list,
// &show=skins another one, and &fighter=ahri one thing, with &move=foxfire_blast picked on its page. The
// filters and the typed text stand beside it: &of=ahri,vi&rarity=epic&q=heart.

import type { ListPicks, ListPlace } from "./list-pages.ts";
import { addressWords } from "./page-address.ts";

/** the words of a view's address */
export interface AddressWords<Kind extends string, FilterName extends string> {
  view: string;
  /** the lists that have an address; the first one is what the plain page shows */
  lists: readonly Kind[];
  /** what one thing of a kind is called, as cdragon/names does; a list of several kinds has none */
  parameters: Partial<Record<Kind, string>>;
  /** what each list can be narrowed down by */
  filters: Record<Kind, readonly FilterName[]>;
  /** what can be picked on the page of a thing */
  parts?: Partial<Record<Kind, readonly string[]>>;
}

/** what is picked on a page, as one word: "move:foxfire_blast" */
export const partOf = (name: string, id: string) => `${name}:${id}`;

/** reads and writes the address of a place */
export function createListAddress<Kind extends string, FilterName extends string>(
  words: AddressWords<Kind, FilterName>,
) {
  type Filters = Partial<Record<FilterName, string[]>>;
  type Place = ListPlace<Kind, Filters>;
  const { view, lists, parameters, filters: filterNames, parts = {} } = words;
  const parameterOf = (kind: Kind): string | undefined => parameters[kind];
  const partsOf = (kind: Kind) => (parts as typeof words.parts)?.[kind] ?? [];

  /** the place in the page's address */
  function read(): Place {
    const params = addressWords();
    const kinds = Object.keys(parameters) as Kind[];
    const kind =
      kinds.find((one) => params.has(parameterOf(one) ?? "")) ??
      lists.find((one) => one === params.get("show")) ??
      lists[0];

    const filters: Filters = {};
    for (const name of filterNames[kind]) {
      const ids = (params.get(name) ?? "").split(",").filter(Boolean);
      if (ids.length > 0) {
        filters[name] = ids;
      }
    }
    const open = partsOf(kind).find((one) => params.get(one));
    return {
      kind,
      key: params.get(parameterOf(kind) ?? "") ?? "",
      filters,
      text: params.get("q") ?? "",
      part: open ? partOf(open, params.get(open) ?? "") : "",
    };
  }

  /** its address on this page's folder, without the site */
  function write({ kind, key, filters, text, part }: ListPicks<Kind> & Partial<Place>) {
    const params = new URLSearchParams({ view });
    const parameter = parameterOf(kind);
    if (key && parameter) {
      params.set(parameter, key);
    } else if (kind !== lists[0] && lists.includes(kind)) {
      params.set("show", kind);
    }
    if (key && part) {
      const [name, id] = part.split(":");
      params.set(name, id);
    }

    for (const name of filterNames[kind]) {
      const ids = filters?.[name] ?? [];
      if (ids.length > 0) {
        params.set(name, ids.join(","));
      }
    }
    if (text) {
      params.set("q", text);
    }
    return `?${params}`.replaceAll("%2C", ",");
  }

  return { read, write };
}
