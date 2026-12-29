// What the page of a game with lists shows, and its address: ?view=sounds&list=wushu&lang=ja_jp for a list,
// with what it is narrowed down by (&kind=effects&skin=ahriarcade&moment=kill&about=thorne&q=ace), the
// language it is compared with (&to=en_us) and the line that was played last (&line=e02_kill).
import type { ListPlace } from "../../../lib/list-pages.ts";

/** one list after the other: there is only one kind of page */
export type Page = "list";

export const FILTERS = ["kind", "skin", "moment", "about"] as const;

/** one picked id each */
export type Filters = Partial<Record<(typeof FILTERS)[number], string[]>>;

export type Place = ListPlace<Page, Filters>;

/** what stays the same from list to list */
export interface Languages {
  /** Riot's locale of the voices, "" for the page's own */
  language: string;
  /** a second one beside it, "" for none */
  compared: string;
}

export function placeInAddress(): Place {
  const params = new URLSearchParams(location.search);
  const picked = FILTERS.flatMap((name) => {
    const id = params.get(name);
    return id ? [[name, [id]]] : [];
  });
  return {
    kind: "list",
    key: (params.get("list") ?? "").toLowerCase(),
    filters: Object.fromEntries(picked) as Filters,
    text: params.get("q") ?? "",
    part: params.get("line") ?? "",
  };
}

export function languagesInAddress(): Languages {
  const params = new URLSearchParams(location.search);
  const localeIn = (name: string) => (params.get(name) ?? "").toLowerCase();
  return { language: localeIn("lang"), compared: localeIn("to") };
}

/** the address on this page's folder, without the site */
export function addressOf(
  { key, filters, text, part }: Place,
  { language, compared }: Languages,
): string {
  const params = new URLSearchParams({ view: "sounds" });
  const parts = {
    list: key,
    lang: language,
    to: compared,
    ...Object.fromEntries(FILTERS.map((name) => [name, filters[name]?.[0]])),
    q: text,
    line: part,
  };
  for (const [name, value] of Object.entries(parts)) {
    if (value) {
      params.set(name, value);
    }
  }
  return `?${params}`;
}
