// A changed text as its old and its new version, in pieces: what is only in one of them is marked there.
import { wordDiff } from "../../../lib/word-diff.ts";
import { sidesOf } from "./text-markup.ts";

export interface SidePiece {
  /** "only": not in the other version. "far": in both, and not near anything different */
  kind: "same" | "only" | "far";
  text: string;
}

/** this many words and spaces stay beside what is different, where there is no room for all */
const NEAR = 10;
const WORDS = /\s+|[^\s]+/g;

/** both versions; the old one has its far parts apart, which a phone leaves out */
export function textSides(before: string, after: string) {
  const sides = sidesOf(before, after);
  const pieces = wordDiff(sides.from, sides.to);
  const old: SidePiece[] = [];
  const now: SidePiece[] = [];
  pieces.forEach(({ kind, text }, index) => {
    if (kind === "old") {
      old.push({ kind: "only", text });
    } else if (kind === "new") {
      now.push({ kind: "only", text });
    } else {
      old.push(...withFarApart(text, index === 0, index === pieces.length - 1));
      now.push({ kind: "same", text });
    }
  });
  return { old, now };
}

/** a stretch that is the same: its start and its end are near something different, unless the text begins
 *  or ends there */
function withFarApart(text: string, isStart: boolean, isEnd: boolean): SidePiece[] {
  const words = text.match(WORDS) ?? [];
  const head = isStart ? 0 : NEAR;
  const tail = isEnd ? 0 : NEAR;
  // nothing is gained by leaving out a word or two
  if (words.length <= head + tail + NEAR) {
    return [{ kind: "same", text }];
  }
  const end = words.length - tail;
  const pieces: SidePiece[] = [
    { kind: "same", text: words.slice(0, head).join("") },
    { kind: "far", text: words.slice(head, end).join("") },
    { kind: "same", text: words.slice(end).join("") },
  ];
  return pieces.filter((piece) => piece.text !== "");
}
