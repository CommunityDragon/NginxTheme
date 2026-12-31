// The lists of the page: what the filters and the typed text leave of a kind, the newest first and in groups.
import { type Entry, filtered, filtersAmong } from "../../../lib/filtered.ts";
import { folded } from "../../../lib/fold.ts";
import { legendStyle } from "../../../lib/tft-collection.ts";
import { inOrder } from "../../../lib/words.ts";
import { FILTERS, type FilterName, type Filters, type Kind } from "./address.ts";
import { type Listed, type Look, RARITIES } from "./files.ts";

/** things of one kind under a heading */
export interface Group {
  /** the key of its title, or of the group in the files */
  id: string;
  /** the game's name for it, "" for one that the page names */
  name: string;
  kind: Kind;
  things: Listed[];
}

/** the headings of the legends, in this order */
const STYLES = ["legends", "chibis", "unbound"];

/** arenas that are in no group, after all others */
const OTHERS = "others";

/** what the typed text looks in, besides the name */
const textOf = ({ family, tags, levels }: Look, english: string) =>
  [
    english,
    family?.name,
    ...tags.map(({ name }) => name),
    ...levels.flatMap(({ key, itemId }) => [key, itemId]),
  ].join("\n");

const stylePlace = ({ kind, thing }: Listed) =>
  kind === "legends" ? STYLES.indexOf(legendStyle(thing.id)) : 0;

/** what comes later in the game has higher numbers, its species and groups too */
const byNewness = (one: Listed, other: Listed) =>
  stylePlace(one) - stylePlace(other) ||
  (other.thing.family?.id ?? -1) - (one.thing.family?.id ?? -1) ||
  other.thing.number - one.thing.number;

/** the things of a list, ready to be looked through; `englishOf` has their English names on other pages */
export const entriesOf = (
  kind: Kind,
  looks: Look[],
  englishOf: (kind: Kind, look: Look) => { english?: string; search?: string[] },
): Entry<Listed>[] =>
  looks
    .map((thing): Listed => ({ kind, thing }))
    .sort(byNewness)
    .map((listed) => {
      const { english = "", search } = englishOf(kind, listed.thing);
      return {
        thing: listed,
        name: folded(listed.thing.name),
        text: folded(textOf(listed.thing, english)),
        search,
      };
    });

interface Question {
  kind: Kind;
  filters: Filters;
  text: string;
}

/** what each filter compares with */
const valuesOf = ({ thing: { family, rarity, tags } }: Listed): Record<FilterName, string[]> => ({
  of: family ? [family.key] : [],
  rarity: [rarity],
  feature: tags.map(({ key }) => key),
});

const foundIn = (entries: Entry<Listed>[], { kind, filters, text }: Question) =>
  filtered(entries, valuesOf, { filters: filtersAmong(FILTERS[kind], filters), text });

/** the groups that the things are in, each once: many lists have all in the same one */
export const familiesIn = (entries: Entry<Listed>[]) =>
  new Map(
    entries.flatMap(({ thing: { thing } }) =>
      thing.family ? [[thing.family.key, thing.family]] : [],
    ),
  );

/** the things under their headings; what a text finds is together */
export function groupsOf(entries: Entry<Listed>[], question: Question): Group[] {
  const { kind, text } = question;
  const isTogether = text.trim() !== "" || familiesIn(entries).size < 2;
  const headingOf = ({ family, id }: Look) => {
    if (isTogether) {
      return { id: kind, name: "" };
    }
    if (kind === "legends") {
      return { id: legendStyle(id), name: "" };
    }
    return family ? { id: family.key, name: family.name } : { id: OTHERS, name: "" };
  };

  const groups = new Map<string, Group>();
  for (const listed of foundIn(entries, question)) {
    const heading = headingOf(listed.thing);
    const group = groups.get(heading.id) ?? { ...heading, kind, things: [] };
    group.things.push(listed);
    groups.set(heading.id, group);
  }
  return [...groups.values()];
}

export interface Choice {
  id: string;
  /** in the files; a rarity has its name on the page */
  name: string;
}

/** all that a filter can have in a list */
function choicesIn(entries: Entry<Listed>[], name: FilterName): Choice[] {
  const things = entries.map(({ thing }) => thing.thing);
  if (name === "rarity") {
    const rarities = things.map(({ rarity }) => rarity);
    return inOrder(RARITIES, rarities).map((id) => ({ id, name: "" }));
  }

  const { compare } = new Intl.Collator(window.CD.lang, { numeric: true });
  const named =
    name === "of"
      ? [...familiesIn(entries).values()]
      : [...new Map(things.flatMap(({ tags }) => tags).map((tag) => [tag.key, tag])).values()];
  return named
    .map(({ key, name: title }) => ({ id: key, name: title }))
    .sort((one, other) => compare(one.name, other.name));
}

/** how many choices make a filter worth its place: a feature is something that others do not have */
const FEWEST: Record<FilterName, number> = { of: 2, rarity: 2, feature: 1 };

/** the filters that nearly always have something, which keep their place while the list is on its way */
const EXPECTED: Partial<Record<Kind, readonly FilterName[]>> = {
  legends: ["of", "rarity", "feature"],
  arenas: ["of", "rarity", "feature"],
  booms: ["rarity", "feature"],
  portals: ["rarity"],
};

/** those that a list can be narrowed down by */
export const filtersOf = (kind: Kind, entries: Entry<Listed>[]): readonly FilterName[] =>
  entries.length === 0
    ? (EXPECTED[kind] ?? [])
    : FILTERS[kind].filter((name) => choicesIn(entries, name).length >= FEWEST[name]);

/** what a filter can have, with those that the other filters leave */
export function choicesOf(
  entries: Entry<Listed>[],
  name: FilterName,
  { kind, filters }: Omit<Question, "text">,
): Choice[] {
  const { [name]: picked = [], ...others } = filters;
  const left = foundIn(entries, { kind, filters: others, text: "" });
  const used = new Set([...left.flatMap((listed) => valuesOf(listed)[name]), ...picked]);
  return choicesIn(entries, name).filter(({ id }) => used.has(id));
}

/** what else is of the species or in the group, none in a list that has only one of them */
export const alikeOf = (entries: Entry<Listed>[], { family }: Look): Listed[] =>
  family && familiesIn(entries).size > 1
    ? entries.map(({ thing }) => thing).filter(({ thing }) => thing.family?.key === family.key)
    : [];
