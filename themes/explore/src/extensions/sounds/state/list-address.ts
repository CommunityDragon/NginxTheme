// What the page of a game with lists shows, and its address: ?view=sounds&show=agents&q=vi for the lists of a
// group, and ?view=sounds&list=wushu&lang=ja_jp for one list, with what it is narrowed down by
// (&kind=effects&skin=ahriarcade&moment=kill&about=thorne&q=ace), the language it is compared with (&to=en_us)
// and the line that was played last (&line=e02_kill).

import type { ListAddress, ListPlace } from "../../../lib/list-pages.ts";
import { addressWords, pageAddress } from "../../../lib/page-address.ts";

/** the names of the groups are looked through, and not filtered */
export type NoFilters = Record<string, never>;

export const FILTERS = ["kind", "skin", "moment", "about"] as const;

/** one picked id each */
export type Filters = Partial<Record<(typeof FILTERS)[number], string>>;

/** what is picked on the page of a list */
export interface Picked extends Filters {
  /** typed in the filter of its lines */
  text?: string;
  /** the line that was played last */
  line?: string;
}

/** what stays the same from list to list */
export interface Languages {
  /** Riot's locale of the voices, "" for the page's own */
  language: string;
  /** a second one beside it, "" for none */
  compared: string;
}

/** what the address calls each of the picks */
const PARAMETERS = {
  ...(Object.fromEntries(FILTERS.map((name) => [name, name])) as Record<
    (typeof FILTERS)[number],
    string
  >),
  text: "q",
  line: "line",
} satisfies Record<keyof Picked, string>;

const PICKS = Object.keys(PARAMETERS) as (keyof Picked)[];

/** the picks as a part of the address */
export function partOf(picked: Picked) {
  const params = new URLSearchParams();
  for (const name of PICKS) {
    const value = picked[name];
    if (value) {
      params.set(PARAMETERS[name], value);
    }
  }
  return String(params);
}

export function pickedIn(part: string): Picked {
  const params = new URLSearchParams(part);
  return Object.fromEntries(
    PICKS.flatMap((name) => {
      const value = params.get(PARAMETERS[name]);
      return value ? [[name, value]] : [];
    }),
  );
}

export function languagesInAddress(): Languages {
  const params = addressWords();
  const localeIn = (name: string) => (params.get(name) ?? "").toLowerCase();
  return { language: localeIn("lang"), compared: localeIn("to") };
}

/** `groupOf` says which group a list is in, "" as long as that is not known */
export function createAddress(
  groups: readonly string[],
  groupOf: (list: string) => string,
  languages: () => Languages,
): ListAddress<string, NoFilters> {
  const [first = ""] = groups;

  function read(): ListPlace<string, NoFilters> {
    const params = addressWords();
    const key = params.get("list") ?? "";
    if (key) {
      const part = partOf(pickedIn(pageAddress.now().search));
      return { kind: groupOf(key), key, filters: {}, text: "", part };
    }
    const shown = params.get("show") ?? "";
    const kind = groups.includes(shown) ? shown : first;
    return { kind, key, filters: {}, text: params.get("q") ?? "", part: "" };
  }

  function write({ kind, key, text, part }: ListPlace<string, NoFilters>) {
    const params = new URLSearchParams({ view: "sounds" });
    const { language, compared } = languages();
    const parts = key
      ? [["list", key], ["lang", language], ["to", compared], ...new URLSearchParams(part)]
      : [
          ["show", kind === first ? "" : kind],
          ["q", text],
        ];
    for (const [name, value] of parts) {
      if (value) {
        params.set(name, value);
      }
    }
    return `?${params}`;
  }

  // what is typed looks through all groups
  return { kinds: groups, read, write, isAlike: () => true };
}
