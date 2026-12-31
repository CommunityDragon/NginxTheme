// A table of things with their numbers as a text for the clipboard: Excel, Google Sheets and the like put each number
// into a cell of its own.
import type { NumberColumn, TableThing } from "./number-table.ts";

const BETWEEN_CELLS = "\t";
const BETWEEN_ROWS = "\n";
const PERCENT = "%";
/** where a long word may break; it does not show */
const SOFT_HYPHENS = /\u00ad/g;
const DECIMAL_POINTS = /(?<=\d)\.(?=\d)/g;

/** "." or ",": a program for sheets reads "1.5" as the first of May where people write "1,5" */
const decimalSign = () =>
  new Intl.NumberFormat().formatToParts(0.5).find(({ type }) => type === "decimal")?.value ?? ".";

/** `name` is what stands over the names. Behind each name is what the files and the address call the thing */
export function tableText<Thing extends TableThing>(
  name: string,
  columns: NumberColumn<Thing>[],
  things: Thing[],
) {
  const sign = decimalSign();
  const heads = [name, "ID", ...columns.map((column) => column.name)];
  const rows = things.map((thing) => [
    thing.name,
    thing.key,
    ...columns.map((column) => cellText(column, thing, sign)),
  ]);
  return [heads, ...rows].map((cells) => cells.map(asCell).join(BETWEEN_CELLS)).join(BETWEEN_ROWS);
}

/** nothing in it breaks the rows and columns */
const asCell = (text: string) => text.replace(SOFT_HYPHENS, "").replace(/\s+/g, " ");

/** a number to go on working with where that is all of it, and what the table shows where it says more: "≥ 2300", or
 *  "200 Energy" */
function cellText<Thing>(column: NumberColumn<Thing>, thing: Thing, sign: string) {
  const value = column.read(thing);
  if (value === null) {
    return "";
  }
  const shown = column.write(value, thing);
  const isPlain = shown === column.write(value) && !shown.endsWith(PERCENT);
  const number = (isPlain ? String(value) : shown).replace(DECIMAL_POINTS, sign);
  return [number, column.about?.(thing)].filter(Boolean).join(" ");
}
