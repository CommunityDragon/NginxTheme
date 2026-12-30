// The lists of the overview: what the typed text and the filter leave of the units, in order and under their
// headings.
import { type Entry, filtered } from "../../../lib/filtered.ts";
import { folded } from "../../../lib/fold.ts";
import { inOrder, spelledOut } from "../../../lib/words.ts";
import type { Filters } from "./address.ts";
import type { Listed, Unit } from "./files.ts";
import type { Heading, ModelList } from "./games.ts";

/** units under a heading */
export interface Group {
  /** the heading, or the list itself */
  id: string;
  kind: "models";
  things: Listed[];
}

/** what the typed text looks in besides the name */
const textOf = ({ name, about, rarity = "", words = "", forms }: Unit) =>
  [name, about, rarity, words, ...forms.flatMap((form) => [form.name, ...form.keys])].join("\n");

/** the units of a list, ready to be looked through */
export function entriesOf(units: Unit[], list: string): Entry<Listed>[] {
  const { compare } = new Intl.Collator(window.CD.lang, { numeric: true });
  return units
    .filter((unit) => unit.list === list)
    .sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || compare(a.name, b.name))
    .map((thing) => ({
      thing: { kind: "models", thing },
      name: folded(thing.name),
      text: folded(textOf(thing)),
    }));
}

/** the headings that have units in a list; one that nobody told of comes last, with the makers' name */
export function headingsIn(headings: Heading[], entries: Entry<Listed>[]): Heading[] {
  const told = new Map(headings.map((heading) => [heading.id, heading]));
  const used = entries.map(({ thing }) => thing.thing.group);
  return inOrder([...told.keys()], used).map(
    (id) => told.get(id) ?? { id, name: spelledOut(id), lang: "en" },
  );
}

/** what the text finds and the filter leaves, without the headings that have nothing. The few that a text
 *  finds under many headings are together */
export function groupsOf(
  entries: Entry<Listed>[],
  { id: list, filter }: Pick<ModelList, "id" | "filter">,
  headings: Heading[],
  { text, filters }: { text: string; filters: Filters },
): Group[] {
  const found = filtered(entries, ({ thing }) => ({ of: [thing.group] }), { filters, text });
  const groupOf = ({ thing }: Listed) => (filter && text.trim() ? list : thing.group);
  return inOrder([...headings.map(({ id }) => id), list], found.map(groupOf)).map((id) => ({
    id,
    kind: "models" as const,
    things: found.filter((listed) => groupOf(listed) === id),
  }));
}
