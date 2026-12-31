// The lists of the overviews: what the filters and the typed text leave of a kind, in order and in groups.
import { type Entry, filtered, filtersAmong } from "../../../lib/filtered.ts";
import { folded } from "../../../lib/fold.ts";
import { orderIn, placeIn } from "../../../lib/words.ts";
import {
  type Filters,
  isOverview,
  isSheet,
  type Kind,
  kindsUnder,
  type Narrowing,
  narrowingOf,
  type Sheet,
  type ThingKind,
} from "./address.ts";
import type { Agent, GameEvent, Listed, ListedPass, Season } from "./files.ts";
import { type Library, thingOf } from "./library.ts";
import { PASS_TYPES, rewardsOf } from "./passes.ts";
import { isPlayed, placeInTime } from "./seasons.ts";
import { ROLES } from "./versions.ts";

/** things of one kind under a heading */
export interface Group {
  /** the key of its title, or the id of a weapon, whose name is the title */
  id: string;
  kind: ThingKind;
  things: Listed[];
}

/** the things that a page of numbers is about: they are in the side column, too */
const IN_SHEETS: Record<Sheet, ThingKind[]> = {
  numbers: ["weapons"],
  rules: ["modes", "shields"],
  patches: [],
  missions: ["seasons"],
};

/** the kinds that a list has things of */
export function kindsIn(kind: Kind): ThingKind[] {
  if (isSheet(kind)) {
    return IN_SHEETS[kind];
  }
  return isOverview(kind) ? kindsUnder(kind) : [kind];
}

/** the files that a list is made of */
export function filesOf(kind: Kind): ThingKind[] {
  switch (kind) {
    case "skins":
      return ["weapons", "themes", "skins"];
    case "themes":
      return ["themes", "skins"];
    case "collection":
      return ["agents", "themes", "seasons", "events", ...kindsIn(kind)];
    case "passes":
      // when a pass was there, and the card that stands for it
      return ["agents", "seasons", "events", "cards", "passes"];
    case "seasons":
      return ["passes", "events", "seasons"];
    case "events":
      return ["passes", "cards", "events"];
    case "cards":
    case "sprays":
    case "buddies":
    case "titles":
    case "flex":
      // whose something is stands under its name
      return ["agents", "themes", ...kindsIn(kind)];
    case "patches":
      return ["agents", "weapons", "modes", "shields"];
    default:
      return kindsIn(kind);
  }
}

/** what the page of one thing shows besides */
export function filesOfPage(kind: Kind): ThingKind[] {
  switch (kind) {
    case "agents":
      return ["themes", "weapons", "skins", "cards", "sprays", "buddies", "titles", "passes"];
    case "skins":
      return ["agents", "passes"];
    case "weapons":
      return ["themes", "skins", "shields"];
    case "themes":
      return ["agents", "weapons", "cards", "sprays", "buddies", "titles", "flex", "bundles"];
    case "bundles":
      return ["themes", "weapons", "skins"];
    case "seasons":
      // those of its events
      return ["cards"];
    case "events":
      return ["seasons"];
    case "cards":
    case "sprays":
    case "buddies":
    case "titles":
    case "flex":
      // the one it is from
      return ["passes"];
    default:
      return [];
  }
}

/** the act or the event of a pass; the gear of an agent has none */
export function timeOf(library: Library, { of }: ListedPass): Season | GameEvent | undefined {
  const owner = of ? thingOf(library, of.kind, of.id) : undefined;
  return owner && "start" in owner ? owner : undefined;
}

/** what players see of a title is not its name in the collection; one card has no name */
export const nameOf = ({ kind, thing }: Listed) =>
  (kind === "titles" ? thing.text : thing.name) || thing.name || thing.id;

/** what comes first in its list; the names decide between those that are equal */
function placeOf(library: Library, { kind, thing }: Listed): number {
  switch (kind) {
    case "agents":
      return placeIn(orderIn(library.words.value, "role", ROLES), thing.role.id);
    case "weapons":
      return library.lists.weapons.value.indexOf(thing);
    case "skins": {
      const weapon = thingOf(library, "weapons", thing.weapon);
      const place = weapon ? library.lists.weapons.value.indexOf(weapon) : 0;
      return place * 2 + (thing.isStandard ? 0 : 1);
    }
    case "ranks":
      return thing.number;
    case "borders":
      return thing.level;
    case "maps":
      // the small ones of other modes have no place on earth
      return thing.coordinates ? 0 : 1;
    case "passes": {
      const time = timeOf(library, thing);
      return time ? placeInTime(time) : 0;
    }
    case "seasons":
    case "events":
      return placeInTime(thing);
    default:
      return 0;
  }
}

/** the texts of a thing that the filter looks in, besides its name */
function textOf(library: Library, listed: Listed) {
  const { kind, thing } = listed;
  const owners = library.owners.value;
  const texts = [thing.name, owners.agentOf(listed)?.name, owners.themeOf(listed)?.name];
  if (kind === "agents") {
    texts.push(thing.role.name, ...thing.abilities.map(({ name }) => name));
  }
  if (kind === "skins") {
    texts.push(thingOf(library, "weapons", thing.weapon)?.name);
  }
  if (kind === "passes") {
    texts.push(...rewardsOf(thing).map(({ name }) => name));
  }
  if ("description" in thing) {
    texts.push(thing.description);
  }
  return texts.filter(Boolean).join("\n");
}

const byName = () => new Intl.Collator(window.CD.lang, { numeric: true }).compare;

/** what a list leaves out: a season itself, which is not played but its acts are, and an event that has no
 *  name before the passes are there */
const isShown = ({ kind, thing }: Listed) =>
  kind === "seasons" ? isPlayed(thing) : kind !== "events" || thing.name !== "";

/** the things of a kind that are asked for, in the order of their list */
function sorted(library: Library, kind: ThingKind, isAsked: (listed: Listed) => boolean) {
  const compare = byName();
  return library.lists[kind].value
    .map((thing) => ({ kind, thing }) as Listed)
    .filter(isAsked)
    .map((listed) => ({ listed, name: nameOf(listed), place: placeOf(library, listed) }))
    .sort((a, b) => a.place - b.place || compare(a.name, b.name))
    .map(({ listed }) => listed);
}

/** the things of a list, ready to be looked through */
export const entriesOf = (library: Library, kind: Kind): Entry<Listed>[] =>
  kindsIn(kind)
    .flatMap((file) => sorted(library, file, isShown))
    .map((listed) => ({
      thing: listed,
      name: folded(nameOf(listed)),
      text: folded(textOf(library, listed)),
    }));

/** what each filter compares with */
const valuesOf = ({ kind, thing }: Listed): Record<Narrowing, string[]> => ({
  of: kind === "skins" ? [thing.weapon] : [],
  line: kind === "skins" && thing.theme ? [thing.theme] : [],
});

interface Question {
  kind: Kind;
  filters: Filters;
  text: string;
}

/** what is left of the entries: first those with the typed text in their name, then in their text */
export const foundIn = (entries: Entry<Listed>[], { kind, filters, text }: Question): Listed[] =>
  filtered(entries, valuesOf, {
    filters: filtersAmong(narrowingOf(kind), filters),
    text,
  });

/** the heading of a thing. All skins are under their weapons; the few that a search or a skin line leaves
 *  are together, and so are the things of a kind among others */
function headingOf({ kind, thing }: Listed, { isNarrow, isAmongOthers }: Record<string, boolean>) {
  switch (kind) {
    case "agents":
      return `role_${thing.role.id}`;
    case "weapons":
      return `class_${thing.class.id}`;
    case "skins":
      return isNarrow ? kind : thing.weapon;
    case "passes":
      return isAmongOthers ? kind : `pass_${thing.type}`;
    default:
      return kind;
  }
}

/** these stay in their order, whichever has the newest, and a type that came later is after them; all other groups
 *  are as their things are */
const PASS_GROUPS = PASS_TYPES.map((type) => `pass_${type}`);

/** the things under their headings, without the headings that have none */
export function groupsOf(entries: Entry<Listed>[], question: Question): Group[] {
  const { filters, text } = question;
  const place = {
    isNarrow: text.trim() !== "" || filters.line !== undefined,
    isAmongOthers: isOverview(question.kind),
  };
  const groups = new Map<string, Group>();
  for (const listed of foundIn(entries, question)) {
    const id = headingOf(listed, place);
    const group = groups.get(id) ?? { id, kind: listed.kind, things: [] };
    group.things.push(listed);
    groups.set(id, group);
  }
  return [...groups.values()].sort(
    (a, b) => placeIn(PASS_GROUPS, a.id) - placeIn(PASS_GROUPS, b.id),
  );
}

export interface Choice {
  /** what the filter keeps: the ids of all with the name, "theme_oni,theme_oni2" */
  id: string;
  name: string;
}

/** what a filter of the skins can have, with those that the other filter leaves */
export function choicesOf(
  library: Library,
  entries: Entry<Listed>[],
  name: Narrowing,
  filters: Filters,
): Choice[] {
  const { [name]: picked = [], ...others } = filters;
  const left = foundIn(entries, { kind: "skins", filters: others, text: "" });
  const used = new Set([...left.flatMap((listed) => valuesOf(listed)[name]), ...picked]);
  if (name === "of") {
    return library.lists.weapons.value.filter(({ id }) => used.has(id));
  }

  // a skin line that came back is another theme with the same name
  const names = new Map<string, string[]>();
  for (const theme of library.lists.themes.value.filter(({ id }) => used.has(id))) {
    names.set(theme.name, [...(names.get(theme.name) ?? []), theme.id]);
  }
  const compare = byName();
  return [...names]
    .map(([title, ids]) => ({ id: ids.join(","), name: title }))
    .sort((a, b) => compare(a.name, b.name));
}

/** the ability with the typed text in its name, when the agent's own name does not have it */
export function abilityNamed({ name, abilities }: Agent, text: string) {
  const word = folded(text.trim());
  if (word === "" || folded(name).includes(word)) {
    return undefined;
  }
  return abilities.find((ability) => folded(ability.name).includes(word));
}

/** the things of a kind that belong to an agent or a theme */
export function ownedBy(library: Library, kind: ThingKind, owner: string): Listed[] {
  const { agentOf, themeOf } = library.owners.value;
  return sorted(library, kind, (listed) => (agentOf(listed) ?? themeOf(listed))?.id === owner);
}

/** all skins of a weapon, the one it comes with first */
export const skinsOf = (library: Library, weapon: string): Listed[] =>
  sorted(library, "skins", ({ kind, thing }) => kind === "skins" && thing.weapon === weapon);
