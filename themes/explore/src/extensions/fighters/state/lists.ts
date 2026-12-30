// The lists of the overviews: what the filters and the typed text leave of a kind, in order and in groups.
import { type Entry, filtered, filtersAmong } from "../../../lib/filtered.ts";
import { folded } from "../../../lib/fold.ts";
import { inOrder, orderIn, placeIn } from "../../../lib/words.ts";
import {
  COLLECTIBLES,
  FILTERS,
  type FilterName,
  type Filters,
  isCollectible,
  type Kind,
  type ThingKind,
} from "./address.ts";
import type { Clothes, Fighter, Listed, Move, Thing } from "./files.ts";
import { fighterOf, type Library } from "./library.ts";

/** things of one kind under a heading */
export interface Group {
  /** the key of its title, or the id of a fighter, whose name is the title */
  id: string;
  kind: ThingKind;
  things: Listed[];
}

/** the files that a list is made of */
export function filesOf(kind: Kind): ThingKind[] {
  switch (kind) {
    case "collectibles":
      return [...COLLECTIBLES];
    case "fighters":
    case "fuses":
      return ["fighters", "fuses"];
    default:
      return [kind];
  }
}

const RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic", "ultimate"];

/** where a piece of the avatar goes, from top to bottom */
const PARTS = [
  "hat",
  "hair",
  "head",
  "faceMask",
  "faceDecal",
  "eyeBrows",
  "nose",
  "facialHair",
  "bodyUpper",
  "backUpper",
  "hands",
  "bodyLower",
  "backLower",
  "feet",
];

const raritiesOf = (library: Library) => orderIn(library.words.value, "rarity", RARITIES);
const partsOf = (library: Library) => orderIn(library.words.value, "part", PARTS);

/** what comes first in its list; the names decide between those that are equal */
function placeOf(library: Library, { kind, thing }: Listed): number {
  switch (kind) {
    case "skins":
      return thing.isBase || !thing.rarity ? -1 : placeIn(raritiesOf(library), thing.rarity);
    case "fuses":
      return thing.isPlayable ? 0 : 1;
    default:
      return 0;
  }
}

/** the fighter something belongs to, null for what is nobody's */
export const ownerOf = (thing: Thing) => ("fighter" in thing ? thing.fighter : null);

/** the buttons of a move as players type them: "j.2H", and "j2H" too */
const notationsOf = ({ notation }: Move) =>
  notation ? [notation, notation.replaceAll(".", "")] : [];

/** the texts of a thing that the filter looks in, besides its name */
function textOf(library: Library, thing: Thing) {
  const texts = "description" in thing ? [thing.description] : [];
  if ("moves" in thing) {
    texts.push(thing.nickname, ...thing.moves.flatMap((move) => [move.name, ...notationsOf(move)]));
  }
  texts.push(fighterOf(library, ownerOf(thing))?.name ?? "");
  return texts.join("\n");
}

/** the things of a list, ready to be looked through: those of a fighter are together, in the order of the
 *  fighters' names, and what is nobody's comes last */
export function entriesOf(library: Library, kind: Kind): Entry<Listed>[] {
  const compare = new Intl.Collator(window.CD.lang, { numeric: true }).compare;
  const ownerName = (thing: Thing) => fighterOf(library, ownerOf(thing))?.name ?? "\uffff";

  return filesOf(kind).flatMap((file) =>
    library.lists[file].value
      .map((thing) => ({ kind: file, thing }) as Listed)
      .map((listed) => ({
        listed,
        owner: ownerName(listed.thing),
        place: placeOf(library, listed),
      }))
      .sort(
        (a, b) =>
          compare(a.owner, b.owner) ||
          a.place - b.place ||
          compare(a.listed.thing.name, b.listed.thing.name),
      )
      .map(({ listed }) => ({
        thing: listed,
        name: folded(listed.thing.name),
        text: folded(textOf(library, listed.thing)),
      })),
  );
}

/** what each filter compares with */
const valuesOf = ({ thing }: Listed): Record<FilterName, string[]> => ({
  of: [ownerOf(thing) ?? ""],
  part: ["part" in thing ? thing.part : ""],
  rarity: [("rarity" in thing && thing.rarity) || ""],
});

/** what is left of the entries: first those with the typed text in their name, then in their text */
export const foundIn = (
  entries: Entry<Listed>[],
  { kind, filters, text }: { kind: Kind; filters: Filters; text: string },
): Listed[] => filtered(entries, valuesOf, { filters: filtersAmong(FILTERS[kind], filters), text });

/** the heading of a thing: skins are under their fighter, and clothes under where they go */
function groupOf({ kind, thing }: Listed, list: Kind) {
  if (list === "skins") {
    return ownerOf(thing) ?? "";
  }
  return list === "avatar" ? `part_${(thing as Clothes).part}` : kind;
}

/** the piece of the avatar that a heading is about */
export const partIn = (heading: string) => heading.replace("part_", "");

/** the things under their headings, without the headings that have none; those of the avatar have an order of
 *  their own */
export function groupsOf(library: Library, list: Kind, things: Listed[]): Group[] {
  const groups = new Map<string, Group>();
  for (const listed of things) {
    const id = groupOf(listed, list);
    const group = groups.get(id) ?? { id, kind: listed.kind, things: [] };
    group.things.push(listed);
    groups.set(id, group);
  }

  const all = [...groups.values()];
  if (list !== "avatar") {
    return all;
  }
  const placeOfGroup = ({ id }: Group) => placeIn(partsOf(library), partIn(id));
  return all.sort((a, b) => placeOfGroup(a) - placeOfGroup(b));
}

/** the ids that a filter can have in a list, and those that are picked */
export function choicesOf(
  library: Library,
  entries: Entry<Listed>[],
  name: FilterName,
  picked: string[] = [],
): string[] {
  const used = [...entries.flatMap(({ thing }) => valuesOf(thing)[name]), ...picked];
  const orders: Record<FilterName, readonly string[]> = {
    of: library.lists.fighters.value.map(({ id }) => id),
    part: partsOf(library),
    rarity: raritiesOf(library),
  };
  return inOrder(orders[name], used.filter(Boolean));
}

/** the move with the typed text in its name or with these buttons, when the fighter's own name does not have
 *  it */
export function moveNamed({ name, nickname, moves }: Fighter, text: string) {
  const word = folded(text.trim());
  if (word === "" || folded(`${name}\n${nickname}`).includes(word)) {
    return undefined;
  }
  return (
    moves.find((move) => notationsOf(move).some((buttons) => folded(buttons) === word)) ??
    moves.find((move) => folded([move.name, ...notationsOf(move)].join("\n")).includes(word))
  );
}

/** whether two lists have the same filters, which stay on the way from one to the other */
export const areAlike = (one: Kind, other: Kind) => {
  const isOneOf = (kind: Kind) => kind === "collectibles" || isCollectible(kind);
  return one === other || (isOneOf(one) && isOneOf(other));
};

/** the things of a kind that a fighter has, in the order of their list */
export const ownedBy = (library: Library, kind: ThingKind, fighter: string | null) =>
  fighter
    ? entriesOf(library, kind)
        .map(({ thing }) => thing)
        .filter(({ thing }) => ownerOf(thing) === fighter)
    : [];
