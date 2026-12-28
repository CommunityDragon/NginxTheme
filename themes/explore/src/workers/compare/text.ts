// What is different between two texts, line by line.
import { wordDiff } from "../../lib/word-diff.ts";
import { align } from "./align.ts";
import type { Hunk, Line } from "./protocol.ts";

/** unchanged lines shown around a change */
const AROUND = 3;
const MOST_LINES = 4000;
const LONGEST_LINE = 600;
/** a script or a stylesheet made small has everything on a few lines */
const TOO_LONG = 2000;

/** the lines of a text; one made small is laid out first, a statement a line */
export function linesOf(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  return lines.some((line) => line.length > TOO_LONG)
    ? lines.flatMap((line) => line.replace(/([;{}])(?=[^;{}\s)])/g, "$1\n").split("\n"))
    : lines;
}

/** the changed lines with their surroundings, and how many lines changed */
export function compareText(before: string, after: string): { hunks: Hunk[]; total: number } {
  const lines = allLines(linesOf(before), linesOf(after));
  const isNear = nearChange(lines);
  const hunks: Hunk[] = [];
  let shown = 0;
  let total = 0;

  for (const [index, line] of lines.entries()) {
    total += line.fate === "same" ? 0 : 1;
    if (!isNear[index] || shown >= MOST_LINES) {
      continue;
    }
    if (index === 0 || !isNear[index - 1]) {
      hunks.push({ lines: [] });
    }
    hunks.at(-1)?.lines.push({ ...line, text: line.text.slice(0, LONGEST_LINE) });
    shown += 1;
  }
  for (const hunk of hunks) {
    markPieces(hunk.lines);
  }
  return { hunks, total };
}

/** lines that share less than this much have nothing to do with each other */
const ALIKE = 0.4;

/** where as many lines came as went, marks what is different inside each pair */
function markPieces(lines: Line[]) {
  let start = 0;
  while (start < lines.length) {
    const removed = runOf(lines, start, "removed");
    const added = runOf(lines, start + removed.length, "added");

    if (removed.length === added.length) {
      for (const [index, line] of removed.entries()) {
        markPair(line, added[index]);
      }
    }
    start += Math.max(1, removed.length + added.length);
  }
}

/** the lines of one fate that follow each other from `start` on */
function runOf(lines: Line[], start: number, fate: Line["fate"]) {
  let end = start;
  while (lines[end]?.fate === fate) {
    end += 1;
  }
  return lines.slice(start, end);
}

function markPair(old: Line, now: Line) {
  const pieces = wordDiff(old.text, now.text, true);
  const shared = pieces.reduce(
    (sum, { kind, text }) => sum + (kind === "same" ? text.length : 0),
    0,
  );
  if (shared < ALIKE * Math.max(old.text.length, now.text.length)) {
    return;
  }
  const side = (left: "old" | "new") =>
    pieces
      .filter(({ kind }) => kind !== left)
      .map(({ kind, text }) => ({ text, isMarked: kind !== "same" }));
  old.pieces = side("new");
  now.pieces = side("old");
}

/** every line of both texts in reading order: what is gone before what came */
function allLines(before: string[], after: string[]): Line[] {
  const lines: Line[] = [];
  let i = 0;
  let j = 0;

  for (const [oldPlace, newPlace] of [
    ...align(before, after),
    [before.length, after.length] as const,
  ]) {
    for (; i < oldPlace; i += 1) {
      lines.push({ fate: "removed", text: before[i], before: i + 1 });
    }
    for (; j < newPlace; j += 1) {
      lines.push({ fate: "added", text: after[j], after: j + 1 });
    }

    if (oldPlace < before.length) {
      lines.push({ fate: "same", text: after[j], before: i + 1, after: j + 1 });
      i += 1;
      j += 1;
    }
  }
  return lines;
}

/** whether a line is a change or close to one */
function nearChange(lines: Line[]): boolean[] {
  const isNear = new Array<boolean>(lines.length).fill(false);
  for (const [index, { fate }] of lines.entries()) {
    if (fate !== "same") {
      isNear.fill(true, Math.max(0, index - AROUND), index + AROUND + 1);
    }
  }
  return isNear;
}
