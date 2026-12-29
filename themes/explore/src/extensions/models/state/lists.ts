// The lists of the overview: what the typed text leaves of the units, in order and under their headings.
import { type Entry, filtered } from "../../../lib/filtered.ts";
import { folded } from "../../../lib/fold.ts";
import type { ListName } from "./address.ts";
import type { Listed, Unit } from "./files.ts";

/** units under a heading */
export interface Group {
  /** the key of its title */
  id: string;
  kind: "models";
  things: Listed[];
}

/** the headings of each list */
export const HEADINGS: Record<ListName, string[]> = {
  champions: ["champions"],
  monsters: ["monsters"],
  legends: ["legends", "chibis", "unbound"],
  arenas: ["arenas"],
};

/** what the typed text looks in besides the name */
const textOf = ({ name, about, forms }: Unit) =>
  [name, about, ...forms.flatMap((form) => [form.name, ...form.keys])].join("\n");

/** the units of a list by name, ready to be looked through */
export function entriesOf(units: Unit[], list: ListName): Entry<Listed>[] {
  const { compare } = new Intl.Collator(window.CD.lang, { numeric: true });
  return units
    .filter((unit) => unit.list === list)
    .sort((a, b) => compare(a.name, b.name))
    .map((thing) => ({
      thing: { kind: "models", thing },
      name: folded(thing.name),
      text: folded(textOf(thing)),
    }));
}

/** what the text finds, without the headings that have nothing */
export function groupsOf(entries: Entry<Listed>[], list: ListName, text: string): Group[] {
  const found = filtered(entries, () => ({}), { filters: {}, text });
  return HEADINGS[list]
    .map((id) => ({
      id,
      kind: "models" as const,
      things: found.filter(({ thing }) => thing.group === id),
    }))
    .filter(({ things }) => things.length > 0);
}
