// What is different between two versions of a sentence, word by word.

/** a piece of the sentence: in both, only in the old one or only in the new one */
export interface Piece {
  kind: "same" | "old" | "new";
  text: string;
}

/** words, and tags as a whole; Chinese has no spaces, so each character counts */
const WORDS =
  /@[^@\s]+@|<[^<>]*>|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|\n|[^\s@<\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+|[^\S\n]+|[@<]/gu;

/** names, numbers and single signs: a line of a script has few spaces */
const CODE = /[\p{L}_$][\p{L}\p{N}_$]*|\d+(?:\.\d+)*|\s+|./gsu;

/** the pieces of both sentences, or lines of code, in reading order, neighbours of a kind joined */
export function wordDiff(before: string, after: string, isCode = false): Piece[] {
  const pattern = isCode ? CODE : WORDS;
  const allOld = before.match(pattern) ?? [];
  const allNow = after.match(pattern) ?? [];
  const pieces: Piece[] = [];
  const add = (kind: Piece["kind"], text: string) => {
    const last = pieces.at(-1);
    if (last?.kind === kind) {
      last.text += text;
    } else {
      pieces.push({ kind, text });
    }
  };

  // most of a long text comes before the first difference
  const start = sameStart(allOld, allNow);
  if (start > 0) {
    add("same", allNow.slice(0, start).join(""));
  }
  const old = allOld.slice(start);
  const now = allNow.slice(start);
  const common = commonLengths(old, now);

  let i = 0;
  let j = 0;
  while (i < old.length || j < now.length) {
    if (i < old.length && j < now.length && old[i] === now[j]) {
      add("same", now[j]);
      i += 1;
      j += 1;
    } else if (j >= now.length || (i < old.length && common[i + 1][j] >= common[i][j + 1])) {
      add("old", old[i]);
      i += 1;
    } else {
      add("new", now[j]);
      j += 1;
    }
  }
  return pieces;
}

/** how many words both start with */
function sameStart(old: string[], now: string[]) {
  let count = 0;
  while (count < old.length && old[count] === now[count]) {
    count += 1;
  }
  return count;
}

/** how many words and spaces stay next to what is different */
const NEAR = 14;

/** the pieces without what is far from anything different: "… dealing 40 magic damage …" */
export const shortened = (pieces: Piece[]) =>
  pieces.map((piece, index) => {
    const words = piece.kind === "same" ? (piece.text.match(WORDS) ?? []) : [];
    const after = index === 0 ? "" : words.slice(0, NEAR).join("").trimEnd();
    const before = index === pieces.length - 1 ? "" : words.slice(-NEAR).join("").trimStart();
    const isLong = after.length + before.length < piece.text.length - NEAR;
    return words.length > 0 && isLong
      ? { ...piece, text: [after, "…", before].filter(Boolean).join(" ") }
      : piece;
  });

/** common[i][j]: how many pieces old[i..] and now[j..] share, in order */
function commonLengths(old: string[], now: string[]) {
  const common = Array.from({ length: old.length + 1 }, () => new Uint16Array(now.length + 1));
  for (let i = old.length - 1; i >= 0; i -= 1) {
    for (let j = now.length - 1; j >= 0; j -= 1) {
      common[i][j] =
        old[i] === now[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);
    }
  }
  return common;
}
