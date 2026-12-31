// A table of things with their numbers, and a few of them side by side: which numbers there are, the order that a
// press on one of them gives, and which value is the best. The parts of the page are components/NumberTable and
// components/NumberSides.

/** what the table shows of a thing besides its numbers */
export interface TableThing {
  /** what the address calls it */
  key: string;
  name: string;
  /** of the name, when it is not in the page's language */
  lang?: string;
  /** a small picture; "" for one without, when others have one */
  picture?: string;
  /** for the comparison, where it is larger */
  pictureLarge?: string;
  /** a colour around the picture */
  ring?: string;
}

/** a number that every thing of a list has: a column of the table, and a row of the comparison */
export interface NumberColumn<Thing> {
  /** what the address calls it */
  id: string;
  name: string;
  /** how many have room in it, for one with values that are longer than its name */
  letters?: number;
  /** what it costs, and how long something takes */
  isLessBetter?: boolean;
  /** as exact as it is written: two that look the same are the same. null for a thing without it */
  read: (thing: Thing) => number | null;
  write: (value: number, thing?: Thing) => string;
  /** smaller, beside the number: the champion has energy and not mana */
  about?: (thing: Thing) => string | undefined;
  /** false for things of which none is better than the others in this: mana and energy */
  isAlike?: (things: Thing[]) => boolean;
}

/** how the table is sorted: the address has "price", and "-price" for the most first */
export interface Order {
  id: string;
  isMostFirst: boolean;
}

/** what stands for a number that a thing does not have */
export const NO_NUMBER = "–";

/** what a press on a column has to know of it */
export type Sortable = Pick<NumberColumn<never>, "id" | "isLessBetter">;

/** the column of the names, from A to Z first */
export const BY_NAME: Sortable = { id: "name", isLessBetter: true };

/** the order that the address says, or the one that the table starts with */
export function orderIn(columns: Sortable[], sort: string, start: string): Order {
  const id = sort.replace(/^-/, "");
  return [BY_NAME, ...columns].some((column) => column.id === id)
    ? { id, isMostFirst: sort.startsWith("-") }
    : { id: start, isMostFirst: false };
}

/** what the address has for an order, "" for the one that the table starts with */
export function sortOf({ id, isMostFirst }: Order, start: string) {
  const sort = isMostFirst ? `-${id}` : id;
  return sort === start ? "" : sort;
}

/** a press on a column: the best first, and the other way round with the next press */
export const nextOrder = ({ id, isMostFirst }: Order, pressed: Sortable): Order =>
  pressed.id === id
    ? { id, isMostFirst: !isMostFirst }
    : { id: pressed.id, isMostFirst: !pressed.isLessBetter };

/** those without the number are last either way; equal ones stay as they came */
export function sortedBy<Thing extends TableThing>(
  columns: NumberColumn<Thing>[],
  things: Thing[],
  { id, isMostFirst }: Order,
) {
  const way = isMostFirst ? -1 : 1;
  if (id === BY_NAME.id) {
    return [...things].sort((a, b) => way * a.name.localeCompare(b.name, window.CD.lang));
  }
  const column = columns.find((one) => one.id === id);
  if (!column) {
    return things;
  }

  const values = new Map(things.map((thing) => [thing, column.read(thing)]));
  return [...things].sort((a, b) => {
    const [one, other] = [values.get(a) ?? null, values.get(b) ?? null];
    if (one === null || other === null) {
      return Number(one === null) - Number(other === null);
    }
    return way * (one - other);
  });
}

/** the best value of some things, undefined when all have the same, when only one has any, or when theirs say
 *  nothing against each other */
export function bestOf<Thing>(column: NumberColumn<Thing>, things: Thing[]) {
  const known = things.filter((thing) => column.read(thing) !== null);
  const values = known.flatMap((thing) => column.read(thing) ?? []);
  if (new Set(values).size < 2 || column.isAlike?.(known) === false) {
    return undefined;
  }
  return column.isLessBetter ? Math.min(...values) : Math.max(...values);
}

/** how far a value is from the best one: "−35" */
export function behindBest<Thing>(column: NumberColumn<Thing>, value: number, best: number) {
  const text = column.write(Math.abs(value - best));
  return value < best ? `−${text}` : `+${text}`;
}

/** what differs in fewer things is not worth a column */
const A_FEW = 3;

/** the numbers in which a few of the things are not like most of them, also by having none; and the others, which
 *  only a comparison of those very things has */
export function telling<Thing>(all: NumberColumn<Thing>[], things: Thing[]) {
  const isTelling = ({ read }: NumberColumn<Thing>) => {
    const counts = new Map<number | null, number>();
    for (const value of things.map(read)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return things.length - Math.max(0, ...counts.values()) >= A_FEW;
  };
  const columns = all.filter(isTelling);
  return { columns, rareColumns: all.filter((column) => !columns.includes(column)) };
}

/** whether the things do not all have the same */
export const isDifferentIn = <Thing>({ read }: NumberColumn<Thing>, things: Thing[]) =>
  new Set(things.map(read)).size > 1;

/** those that stand side by side, without what the version does not have */
export function comparedIn<Thing extends TableThing>(
  things: Thing[],
  picked: string[],
  most: number,
) {
  const found = picked.flatMap((key) => things.find((thing) => thing.key === key) ?? []);
  return [...new Set(found)].slice(0, most);
}
