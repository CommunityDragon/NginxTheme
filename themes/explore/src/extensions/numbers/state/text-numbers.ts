// The numbers in the game's texts, and which of them is which in an older version of the same text: an
// ability's damage has no name in the files, only the words around it.
import { wordDiff } from "../../../lib/word-diff.ts";

/** a number in a text, or one per rank */
export interface TextNumber {
  /** as the text has it: "35/60/85/110/135", "35–95" */
  text: string;
  /** per rank, or one for all; the upper end of a range */
  values: number[];
  /** "%" or "" */
  unit: string;
  isRange: boolean;
  start: number;
  end: number;
}

/** what a text was and is */
export interface TextChange {
  from: string;
  to: string;
}

const NUMBER = String.raw`\d+(?:[.,]\d+)*`;
const LIST = `${NUMBER}(?:/${NUMBER})*`;
const NUMBERS = new RegExp(`(${LIST})(?: ?[–-] ?(${LIST}))?( ?%)?`, "g");

const THOUSANDS = /^\d{1,3}(?:,\d{3})+$/;

/** some languages have a comma in 1,5 */
const amountOf = (text: string) =>
  Number.parseFloat(THOUSANDS.test(text) ? text.replaceAll(",", "") : text.replace(",", "."));

export const numbersIn = (text: string): TextNumber[] =>
  [...text.matchAll(NUMBERS)].map(({ 0: whole, 1: list, 2: upper, 3: percent = "", index }) => ({
    text: whole.slice(0, whole.length - percent.length),
    values: (upper ?? list).split("/").map(amountOf),
    unit: percent.trim(),
    isRange: upper !== undefined,
    start: index,
    end: index + whole.length,
  }));

/** stands for any number, so that a text with other numbers is the same text */
const ANY = "\u0000";
const LETTER = /\p{L}/u;

const withoutNumbers = (text: string) => text.replace(NUMBERS, ` ${ANY} `);

/** so many times as much is another way to write a number: 4.5% and then 0.045 */
const TOO_FAR = 10;

/** whether two amounts can be the same number in two patches */
export function isNear(one: number, other: number) {
  const [least, most] = [Math.min(one, other), Math.max(one, other)];
  return least === 0 || most / least < TOO_FAR;
}

/** two that can be compared: a share is no amount, and a range over the levels no number per rank */
const areAlike = (one: TextNumber, other: TextNumber) =>
  one.unit === other.unit &&
  one.isRange === other.isRange &&
  isNear(one.values[one.values.length - 1], other.values[other.values.length - 1]);

/** the numbers of the new text with what each of them was in the old one: those that have the same words
 *  next to them. `isReworded` when anything but numbers is different */
export function follow({ from, to }: TextChange) {
  const old = numbersIn(from);
  const now = numbersIn(to);
  const before = new Map<TextNumber, TextNumber>();
  let oldAt = 0;
  let nowAt = 0;
  let isReworded = false;

  for (const { kind, text } of wordDiff(withoutNumbers(from), withoutNumbers(to))) {
    const around = text.split(ANY);
    for (let i = 0; i < around.length - 1; i += 1) {
      const isKnown = LETTER.test(around[i]) || LETTER.test(around[i + 1]);
      if (kind === "same" && isKnown && areAlike(old[oldAt], now[nowAt])) {
        before.set(now[nowAt], old[oldAt]);
      }
      oldAt += kind === "new" ? 0 : 1;
      nowAt += kind === "old" ? 0 : 1;
    }
    isReworded ||= kind !== "same" && text.trim() !== "";
  }
  return { before, old, now, isReworded };
}

/** where a sentence or a line ends */
const STOP = /[.!?](?=\s|$)|[。！？\n•]/gu;
/** what is in brackets after a number: "(+50% AP)" */
const BRACKETS = /\s*[(（][^()（）]*[)）]/gu;
/** a sign takes the room of two letters */
const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;

const MOST_BEFORE = 16;
const MOST_AFTER = 24;

let segmenter: Intl.Segmenter | undefined;

/** Thai and Chinese have no spaces between words: the browser knows them */
function wordsOf(text: string) {
  if (!Intl.Segmenter) {
    return text.split(/(?<=\s)/);
  }
  segmenter ??= new Intl.Segmenter(window.CD.lang, { granularity: "word" });
  return [...segmenter.segment(text)].map(({ segment }) => segment);
}

const roomOf = (text: string) => text.length + (text.match(WIDE)?.length ?? 0);

/** as many of the words as fit, from the first one on */
function thatFit(words: string[], most: number) {
  let room = most;
  const end = words.findIndex((word) => {
    room -= roomOf(word);
    return room < 0;
  });
  return end < 0 ? words : words.slice(0, end);
}

/** brackets can be within brackets */
const withoutBrackets = (text: string) => text.replace(BRACKETS, "").replace(BRACKETS, "");

/** up to the last number before this one */
const EARLIER = /^[\s\S]*\d ?%?/;

/** the few words that say what a number is, with a gap where it stands: "dealing … magic damage" */
export function wordsAround(text: string, { start, end }: TextNumber) {
  const upTo = text.slice(0, start);
  const lineStart = [...upTo.matchAll(STOP)].at(-1);
  const before = lineStart ? upTo.slice(lineStart.index + 1) : upTo;
  const [line] = text.slice(end).split(STOP);
  const rest = withoutBrackets(line);

  const [opened, closed] = ["(", ")"].map((sign) => before.lastIndexOf(sign));
  if (opened > closed) {
    const own = rest.slice(0, rest.search(/[)）]/) + 1);
    const [others] = rest.slice(own.length).replace(/^\)+/, "").split(/\d/);
    return `${before.slice(opened)}…${own}${thatFit(wordsOf(others), MOST_AFTER).join("")}`.trim();
  }
  const words = /^\s*[(（]/.test(line) ? rest.split(/\d/)[0] : line.split(/ ?[+]?\d/)[0];
  const lead = withoutBrackets(before).replace(EARLIER, "");
  const said = [
    ...thatFit(wordsOf(lead).reverse(), MOST_BEFORE).reverse(),
    "…",
    ...thatFit(wordsOf(words), MOST_AFTER),
  ];
  return said.join("").replace(/^[\s\d.,;:/%+，、–-]+|[\s,;:+(，、–-]+$/gu, "");
}
