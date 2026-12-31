// What the filters and the typed text leave of a list.
import { folded } from "./fold.ts";
import { fold } from "./name-fit.ts";
import { hasSearchWord } from "./search-words.ts";

/** a thing with what the text is looked for in, folded (lib/fold) */
export interface Entry<Thing> {
  thing: Thing;
  name: string;
  text: string;
  search?: string[];
}

/** ids by the name of a filter: of a thing, or the picked ones */
export type FilterIds = Partial<Record<string, string[]>>;

/** whether a thing has one of the picked ids of every filter */
const fits = (values: FilterIds, filters: FilterIds) =>
  Object.entries(filters).every(([name, ids]) =>
    values[name]?.some((value) => ids?.includes(value)),
  );

/** the filters with these names: a list leaves out those it does not have */
export const filtersAmong = <Filters extends FilterIds>(
  names: readonly string[],
  filters: Filters,
) =>
  Object.fromEntries(
    names.flatMap((name) => (filters[name] ? [[name, filters[name]]] : [])),
  ) as Filters;

/** first the things with the typed text in their name, then those with it in their text */
export function filtered<Thing>(
  entries: Entry<Thing>[],
  valuesOf: (thing: Thing) => FilterIds,
  { filters, text }: { filters: FilterIds; text: string },
): Thing[] {
  const word = folded(text.trim());
  const fitting = entries.filter(({ thing }) => fits(valuesOf(thing), filters));
  if (word === "") {
    return fitting.map(({ thing }) => thing);
  }
  const asked = fold(word).text;
  const exact: Thing[] = [];
  const aliases: Thing[] = [];
  const named: Thing[] = [];
  const told: Thing[] = [];

  for (const entry of fitting) {
    const { name, search, thing } = entry;
    if (name === word) {
      exact.push(thing);
    } else if (asked && search?.includes(asked)) {
      aliases.push(thing);
    } else if (name.includes(word) || hasSearchWord(search, asked)) {
      named.push(thing);
    } else if (entry.text.includes(word)) {
      told.push(thing);
    }
  }
  return [...exact, ...aliases, ...named, ...told];
}
