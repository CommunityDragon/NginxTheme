// The lists of the page: what the filters and the typed text leave of a kind, the newest first and in groups.
import { type Entry, filtered, filtersAmong } from "../../../lib/filtered.ts";
import { folded } from "../../../lib/fold.ts";
import { inOrder, placeIn } from "../../../lib/words.ts";
import { type ChoiceName, FILTERS, type FilterName, type Filters, type Kind } from "./address.ts";
import { type Line, type Listed, type ListedSkin, RARITIES } from "./files.ts";
import { type Library, skinsIn, thingOf } from "./library.ts";
import { COMING, OLDER, placeOf, yearOf } from "./patches.ts";

/** things of one kind under a heading */
export interface Group {
  /** the key of its title, a patch, or a year for all patches of it */
  id: string;
  kind: Kind;
  things: Listed[];
}

/** in place of a rarity, for the filter */
export const NO_RARITY = "none";

/** the files that a list and the page of one of its things are made of */
export const filesOf = (kind: Kind): Kind[] =>
  kind === "skins" || kind === "lines" ? ["skins", "lines"] : [kind];

/** the patch that a thing came with */
export const sinceOf = ({ since }: { since: string | null }) => since ?? OLDER;

const byName = () => new Intl.Collator(window.CD.lang, { numeric: true }).compare;

const byNumber = (one: Listed, other: Listed) => Number(one.thing.id) - Number(other.thing.id);

/** the newest of its skins, which stands for a line in the lists */
export function newestIn(library: Library, line: Line): ListedSkin | undefined {
  const [first, ...others] = skinsIn(library, line);
  return others.reduce(
    (newest, skin) => (placeOf(sinceOf(skin)) >= placeOf(sinceOf(newest)) ? skin : newest),
    first,
  );
}

/** what is new in the patch, or comes with the next one */
const isNewIn = ({ versionName }: Library, since: string) =>
  since === COMING || since === versionName.value;

/** what comes first in its list: the newest, and a line that got a skin */
function newness(library: Library, { kind, thing }: Listed) {
  switch (kind) {
    case "lines": {
      const newest = newestIn(library, thing);
      return newest && isNewIn(library, sinceOf(newest)) ? 1 : 0;
    }
    default:
      return placeOf(sinceOf(thing));
  }
}

/** the prizes are in parts, in this order; what came later is after them */
const TYPES = ["banner", "flag", "frame", "trophy", "pedestal"];

const typePlace = ({ thing }: Listed) => ("type" in thing ? placeIn(TYPES, thing.type) : 0);

/** what decides between things of one patch: for skins how rare they are, and before our files the champion */
function orderOf(one: Listed, other: Listed, compare: (one: string, other: string) => number) {
  if (one.kind === "lines") {
    return compare(one.thing.name, other.thing.name);
  }
  if (one.kind === "banners" || one.kind === "trophies") {
    return 0;
  }
  if (one.kind !== "skins" || other.kind !== "skins") {
    return byNumber(one, other);
  }

  const { thing: skin } = one;
  const { thing: next } = other;
  if (skin.since === null) {
    return compare(skin.championName, next.championName) || byNumber(one, other);
  }
  return rarityPlace(skin) - rarityPlace(next) || compare(skin.name, next.name);
}

const rarityPlace = ({ rarity }: ListedSkin) =>
  rarity === null ? RARITIES.length + 1 : placeIn(RARITIES, rarity);

/** the texts of a thing that the filter looks in, besides its name */
function textOf(library: Library, { kind, thing }: Listed): (string | undefined)[] {
  switch (kind) {
    case "skins": {
      const lines = thing.lines.map((id) => thingOf(library, "lines", id)?.name);
      return [thing.championName, thing.champion, ...lines];
    }
    case "lines":
      return thing.universes.map(({ name }) => name);
    case "icons":
      return [...thing.sets, thing.esports?.event, thing.esports?.team, String(thing.year ?? "")];
    case "emotes":
      return thing.champions.flatMap(({ id, name }) => [name, id]);
    case "wards":
      return thing.sets;
    default:
      return [];
  }
}

/** the things of a kind in the order of their list */
function sorted(library: Library, kind: Kind, isAsked: (listed: Listed) => boolean = () => true) {
  const compare = byName();
  return library.lists[kind].value
    .map((thing) => ({ kind, thing }) as Listed)
    .filter(isAsked)
    .map((listed) => ({ listed, place: newness(library, listed) }))
    .sort(
      (one, other) =>
        typePlace(one.listed) - typePlace(other.listed) ||
        other.place - one.place ||
        orderOf(one.listed, other.listed, compare),
    )
    .map(({ listed }) => listed);
}

/** the things of a list, ready to be looked through */
export const entriesOf = (library: Library, kind: Kind): Entry<Listed>[] =>
  sorted(library, kind).map((listed) => ({
    thing: listed,
    name: folded(listed.thing.name),
    text: folded(textOf(library, listed).filter(Boolean).join("\n")),
  }));

/** what each filter compares with */
function valuesOf({ kind, thing }: Listed): Record<FilterName, string[]> {
  const values = { of: [], theme: [], rarity: [], patch: [sinceOf(thing)], own: [] };
  if (kind === "emotes") {
    return { ...values, of: thing.champions.map(({ id }) => id) };
  }
  if (kind !== "skins") {
    return values;
  }
  const { champion, lines, rarity, own = [] } = thing;
  return { ...values, of: [champion], theme: lines, rarity: [rarity ?? NO_RARITY], own };
}

interface Question {
  kind: Kind;
  filters: Filters;
  text: string;
}

const isBase = ({ kind, thing }: Listed) => kind === "skins" && thing.isBase;

/** what is left of the entries. What a champion looks like without a skin is only there for who looks for the
 *  champion, and stands first then */
export function foundIn(entries: Entry<Listed>[], { kind, filters, text }: Question): Listed[] {
  const own = filtersAmong(FILTERS[kind], filters);
  const found = filtered(entries, valuesOf, { filters: own, text });
  if (own.of) {
    return [...found.filter(isBase), ...found.filter((listed) => !isBase(listed))];
  }
  return text.trim() === "" ? found.filter((listed) => !isBase(listed)) : found;
}

/** the year of the newest patch that brought something */
const yearIn = (entries: Entry<Listed>[]) =>
  entries
    .map(({ thing }) => sinceOf(thing.thing))
    .filter((since) => since !== COMING && since !== OLDER)
    .slice(0, 1)
    .map(yearOf)[0];

/** the kinds that nearly every patch brings something of */
const OFTEN: Kind[] = ["skins", "icons", "emotes"];

/** the heading of a thing: of what comes often this year's patches each have their own, older ones are under
 *  their year */
function headingOf(library: Library, { kind, thing }: Listed, year: string | undefined) {
  if (kind === "banners" || kind === "trophies") {
    return `type_${thing.type}`;
  }
  if (kind === "lines") {
    const newest = newestIn(library, thing);
    const since = newest ? sinceOf(newest) : "";
    return isNewIn(library, since) ? since : "all_lines";
  }
  const since = sinceOf(thing);
  const isThisYear = OFTEN.includes(kind) && yearOf(since) === year;
  return since === OLDER || isNewIn(library, since) || isThisYear ? since : yearOf(since);
}

/** the things under their headings; the few that a search, a champion or a skin line leaves are together */
export function groupsOf(library: Library, entries: Entry<Listed>[], question: Question): Group[] {
  const { kind, filters, text } = question;
  const isNarrow = text.trim() !== "" || filters.of !== undefined || filters.theme !== undefined;
  const year = yearIn(entries);
  const groups = new Map<string, Group>();
  for (const listed of foundIn(entries, question)) {
    const id = isNarrow ? kind : headingOf(library, listed, year);
    const group = groups.get(id) ?? { id, kind, things: [] };
    group.things.push(listed);
    groups.set(id, group);
  }
  return [...groups.values()];
}

export interface Choice {
  id: string;
  /** empty for what has its name on the page: a rarity, a patch */
  name: string;
}

/** the champions of skins or emotes, by their names */
function championsIn(found: Listed[]): Choice[] {
  const names = new Map<string, string>();
  for (const { kind, thing } of found) {
    if (kind === "skins") {
      names.set(thing.champion, thing.championName);
    } else if (kind === "emotes") {
      for (const { id, name } of thing.champions) {
        names.set(id, name);
      }
    }
  }
  return [...names].map(([id, name]) => ({ id, name }));
}

const noneLast = (one: string, other: string) =>
  Number(one === NO_RARITY) - Number(other === NO_RARITY);

/** what a filter can have, with those that the other filters leave */
export function choicesOf(
  library: Library,
  entries: Entry<Listed>[],
  name: ChoiceName,
  { kind, filters }: Omit<Question, "text">,
): Choice[] {
  const { [name]: picked = [], ...others } = filters;
  const left = foundIn(entries, { kind, filters: others, text: "" });
  const used = new Set([...left.flatMap((listed) => valuesOf(listed)[name]), ...picked]);
  const isUsed = ({ id }: { id: string }) => used.has(id);
  const compare = byName();

  switch (name) {
    case "of":
      return championsIn(entries.map(({ thing }) => thing))
        .filter(isUsed)
        .sort((a, b) => compare(a.name, b.name));
    case "theme":
      return library.lists.lines.value
        .filter(isUsed)
        .map(({ id, name: title }) => ({ id, name: title }))
        .sort((a, b) => compare(a.name, b.name));
    case "rarity":
      return inOrder(RARITIES, [...used].sort(noneLast)).map((id) => ({ id, name: "" }));
    default:
      return [...used].sort((a, b) => placeOf(b) - placeOf(a)).map((id) => ({ id, name: "" }));
  }
}

/** which of these some skin of the list has of its own */
export const ownAmong = (entries: Entry<Listed>[], kinds: string[]) =>
  kinds.filter((kind) => entries.some(({ thing }) => valuesOf(thing).own.includes(kind)));

/** all skins of a champion: first what they look like without one, then the newest */
export function skinsOf(library: Library, champion: string): Listed[] {
  const skins = sorted(
    library,
    "skins",
    ({ kind, thing }) => kind === "skins" && thing.champion === champion,
  );
  return [...skins.filter(isBase), ...skins.filter((listed) => !isBase(listed))];
}

/** all skins of a line, the newest first */
export const skinsOfLine = (library: Library, line: string): Listed[] =>
  sorted(library, "skins", ({ kind, thing }) => kind === "skins" && thing.lines.includes(line));

/** the icons or wards of a set, the newest first */
export const thingsOfSet = (library: Library, kind: "icons" | "wards", set: string): Listed[] =>
  sorted(library, kind, ({ thing }) => "sets" in thing && thing.sets.includes(set));

/** the emotes with a champion on them, the newest first */
export const emotesOf = (library: Library, champion: string): Listed[] =>
  sorted(
    library,
    "emotes",
    ({ kind, thing }) => kind === "emotes" && thing.champions.some(({ id }) => id === champion),
  );
