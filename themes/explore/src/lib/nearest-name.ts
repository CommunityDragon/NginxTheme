// The name that somebody most likely meant when no name has what they typed: "Temoo" is Teemo, "leesin" is Lee Sin
// and "gold coin" is Gold Icon.
import { folded } from "./fold.ts";
import { type Folded, fold, NO_SPACES, wordsOf } from "./name-fit.ts";

/** a name, ready to be compared */
export interface SpelledName {
  name: string;
  folded: Folded;
}

export const spelled = (name: string): SpelledName => ({ name, folded: fold(name) });

/** fewer letters are like too many names, and nobody types as many of one */
const LEAST_LETTERS = 3;
const MOST_LETTERS = 30;
/** of so many letters one can be wrong, up to so many */
const LETTERS_PER_MISTAKE = 3;
const MOST_MISTAKES = 3;

/** A shared pair of Chinese characters in a longer title is often a different name. */
function mistakesIn(asked: string) {
  if (/\p{Script=Han}/u.test(asked)) {
    return Math.min(Math.floor(asked.length / LETTERS_PER_MISTAKE), MOST_MISTAKES);
  }
  if (NO_SPACES.test(asked)) {
    return Math.min(Math.floor(asked.length / 2), MOST_MISTAKES);
  }
  const isLongEnough = asked.length >= LEAST_LETTERS && asked.length <= MOST_LETTERS;
  const most = Math.floor((asked.length + 1) / LETTERS_PER_MISTAKE);
  return isLongEnough ? Math.min(most, MOST_MISTAKES) : 0;
}

/** "" when there is none, or when only a filter hides it */
export function nearestName(typed: string, names: Iterable<SpelledName>): string {
  const words = wordsOf(typed);
  const asked = words.join("");
  const most = mistakesIn(asked);
  let best = { cost: Number.POSITIVE_INFINITY, text: "" };
  if (most === 0) {
    return "";
  }

  for (const { name, folded: spelling } of names) {
    for (const [start, end] of partsOf(spelling, words.length, asked)) {
      const part = spelling.text.slice(start, end);
      const changes = changesTo(asked, part, most);
      // the first letter is seldom the wrong one
      const cost = changes + (part[0] === asked[0] ? 0 : 0.5);
      if (changes <= most && cost < best.cost) {
        best = { cost, text: name.slice(spelling.from[start], spelling.from[end - 1] + 1) };
      }
    }
  }
  return folded(best.text) === folded(typed.trim()) ? "" : best.text;
}

/** The parts of a name that can be what was typed, [start, end): about as many words, as somebody can leave out a
 *  space or write one too many. Where words have no spaces between them it is any part of that length */
function* partsOf({ text, starts }: Folded, words: number, asked: string): Generator<Part> {
  const edges = [...starts, text.length];
  for (let first = 0; first < edges.length - 1; first++) {
    for (let count = Math.max(1, words - 1); count <= words + 1; count++) {
      if (first + count < edges.length) {
        yield [edges[first], edges[first + count]];
      }
    }
  }
  if (asked.length >= LEAST_LETTERS && NO_SPACES.test(asked) && NO_SPACES.test(text)) {
    for (let start = 0; start + asked.length <= text.length; start++) {
      yield [start, start + asked.length];
    }
  }
}

type Part = [start: number, end: number];

/** how many letters are wrong: one too many, one missing, another one, or two that changed places. It stops counting
 *  after `most` */
function changesTo(asked: string, part: string, most: number): number {
  if (Math.abs(asked.length - part.length) > most) {
    return most + 1;
  }

  let before: number[] = [];
  let last = Array.from({ length: part.length + 1 }, (_, index) => index);
  for (let i = 1; i <= asked.length; i++) {
    const row = [i];
    for (let j = 1; j <= part.length; j++) {
      const other = asked[i - 1] === part[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j - 1] + 1, last[j] + 1, last[j - 1] + other);
      const isSwapped = i > 1 && asked[i - 1] === part[j - 2] && asked[i - 2] === part[j - 1];
      if (isSwapped) {
        row[j] = Math.min(row[j], before[j - 2] + 1);
      }
    }
    if (Math.min(...row, ...last) > most) {
      return most + 1;
    }
    [before, last] = [last, row];
  }
  return last[part.length];
}
