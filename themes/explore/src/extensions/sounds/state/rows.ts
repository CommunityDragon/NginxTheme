// The lines of a list as the page shows them: under their moments, and those that say the same in one row.
import { folded } from "../../../lib/fold.ts";
import type { Line } from "./files.ts";
import type { Said } from "./games.ts";

/** a line with what the page says about it */
export interface SaidLine {
  line: Line;
  said: Said;
}

/** lines with one title at one moment */
export interface Row {
  key: string;
  said: Said;
  lines: Line[];
}

/** the rows of a moment */
export interface MomentRows {
  moment: string;
  rows: Row[];
}

/** what the visitor narrowed the lines down by, "" for nothing */
export interface Narrowed {
  moment: string;
  about: string;
  text: string;
}

/** every typed word is in the title, in the name of whom it is about, or in the makers' name */
function hasWords({ line, said }: SaidLine, words: string[], nameOf: (id: string) => string) {
  const text = folded(
    [said.title, said.search, said.about && nameOf(said.about), line.id, line.event].join(" "),
  );
  return words.every((word) => text.includes(word));
}

export function narrowed(
  lines: SaidLine[],
  { moment, about, text }: Narrowed,
  nameOf: (id: string) => string,
) {
  const words = folded(text).split(/\s+/).filter(Boolean);
  return lines.filter(
    (one) =>
      (moment === "" || one.said.moment === moment) &&
      (about === "" || one.said.about === about) &&
      (words.length === 0 || hasWords(one, words, nameOf)),
  );
}

/** the moments that the lines have, in the order of the game; others follow as they come */
export function momentsOf(lines: SaidLine[], order: readonly string[]) {
  const there = new Set(lines.map(({ said }) => said.moment));
  const known = order.filter((moment) => there.has(moment));
  const others = [...there].filter((moment) => !order.includes(moment) && moment !== "other");
  return [...known, ...others, ...(there.has("other") ? ["other"] : [])];
}

/** the general ones, then what they are about, then whom they are about */
const placeOf = ({ said }: Row) => (said.isGeneral ? 0 : 1) + (said.about ? 2 : 0);

/** the rows of each moment by title; what the game has the words of stays in the order it is said */
export function rowsByMoment(
  lines: SaidLine[],
  order: readonly string[],
  language: string,
): MomentRows[] {
  const { compare } = new Intl.Collator(language, { numeric: true });
  const rows = new Map<string, Row>();
  for (const { line, said } of lines) {
    const key = `${said.moment}/${said.title}`;
    const row = rows.get(key);
    if (row) {
      row.lines.push(line);
    } else {
      rows.set(key, { key, said, lines: [line] });
    }
  }

  const all = [...rows.values()];
  const byTitle = (a: Row, b: Row) =>
    a.lines[0].text && b.lines[0].text
      ? compare(a.lines[0].id, b.lines[0].id)
      : placeOf(a) - placeOf(b) || compare(a.said.title, b.said.title);
  return momentsOf(lines, order).map((moment) => ({
    moment,
    rows: all.filter(({ said }) => said.moment === moment).sort(byTitle),
  }));
}
