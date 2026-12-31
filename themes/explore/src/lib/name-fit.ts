// How well a name fits what somebody types: "kaisa" is Kai'Sa, "elem lux" is Elementalist Lux. For the site's
// search and for views that find a thing by its name.

/** a text without what people leave out: accents, apostrophes, capitals */
export interface Folded {
  text: string;
  /** where each letter was in the text before */
  from: number[];
  /** where the words start */
  starts: Set<number>;
}

const LETTER = /[\p{L}\p{N}]/u;
const JOINS = /['’`.]/;
/** scripts that write no spaces between words */
export const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

/** One letter as it is compared, "" for what is left out. Lists have tens of thousands of names, so the letters most
 *  names are made of skip the slow way: a phone would stand still while it reads them. */
function plainLetter(letter: string) {
  const isSmall = (letter >= "a" && letter <= "z") || (letter >= "0" && letter <= "9");
  if (isSmall || (letter >= "\u4e00" && letter <= "\u9fff")) {
    return letter;
  }
  if (letter <= "\u007f") {
    return letter >= "A" && letter <= "Z" ? letter.toLowerCase() : "";
  }
  return LETTER.test(letter) ? letter.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase() : "";
}

/** "Kai'Sa" is "kaisa", one word; "Nunu & Willump" is "nunuwillump" with two */
export function fold(text = ""): Folded {
  const from: number[] = [];
  const starts = new Set<number>();
  let folded = "";
  let isInside = false;

  for (let at = 0; at < text.length; at++) {
    const plain = plainLetter(text[at]);
    if (plain === "") {
      isInside &&= JOINS.test(text[at]);
      continue;
    }
    if (!isInside) {
      starts.add(folded.length);
    }
    isInside = true;

    for (const letter of plain) {
      folded += letter;
      from.push(at);
    }
  }
  return { text: folded, from, starts };
}

/** a part of a folded text, [start, end) */
type Part = [number, number];

/** where a word of the query is in a name: at the start of a word, or anywhere without spaces */
export function partOf(name: Folded, word: string): Part | undefined {
  const isAnywhere = NO_SPACES.test(word);
  for (let at = name.text.indexOf(word); at >= 0; at = name.text.indexOf(word, at + 1)) {
    if (isAnywhere || name.starts.has(at)) {
      return [at, at + word.length];
    }
  }
  return undefined;
}

/** how well a name fits, the lowest best */
export interface Fit {
  rank: number;
  parts: Part[];
}

/** the ranks */
export const WHOLE = 0;
const EXACT_SEARCH = 1;
export const START = 2;
const SEARCH_START = 3;
export const WORDS = 4;

/** Prefer the printed name on a tie. Search words have no letters to mark in that name. */
export function betterFit(first?: Fit, second?: Fit) {
  return second && (!first || second.rank < first.rank) ? second : first;
}

/** the fewest letters that say something in the middle of a nickname: "ie" is also in "grievous wounds" */
const LEAST_INSIDE = 4;

/** What was typed is in a nickname: at its start, or two syllables of it anywhere, "kesi" in "jinkesi". */
export function isInNickname(nickname: string, asked: string) {
  const isEnough = asked.length >= LEAST_INSIDE || NO_SPACES.test(asked);
  return isEnough ? nickname.includes(asked) : nickname.startsWith(asked);
}

/** Join the syllables of pinyin even when the visitor typed spaces. */
export function searchFit(aliases: string[] | undefined, words: string[]): Fit | undefined {
  if (!aliases?.length) {
    return undefined;
  }
  const asked = words.join("");
  let rank: number | undefined;
  for (const word of aliases) {
    if (word === asked) {
      return { rank: EXACT_SEARCH, parts: [] };
    }
    if (word.startsWith(asked)) {
      rank = SEARCH_START;
    } else if (rank === undefined && isInNickname(word, asked)) {
      rank = WORDS;
    }
  }
  return rank === undefined ? undefined : { rank, parts: [] };
}

/** the name is the text, starts with it, or has all its words */
export function fitOf(name: Folded, words: string[]): Fit | undefined {
  const asked = words.join("");
  if (name.text.startsWith(asked)) {
    return { rank: name.text === asked ? WHOLE : START, parts: [[0, asked.length]] };
  }
  const parts = words.map((word) => partOf(name, word));
  return parts.every((part) => part !== undefined) ? { rank: WORDS, parts } : undefined;
}

/** one letter fits too much, unless it is a whole syllable */
const LEAST_LETTERS = 2;

/** the words of what is typed, as names are folded; none for too few letters */
export function wordsOf(query: string): string[] {
  const words = query
    .split(/\s+/)
    .map((word) => fold(word).text)
    .filter((word) => word !== "");
  const letters = words.join("");
  const isTooShort = letters.length < LEAST_LETTERS && !NO_SPACES.test(letters);
  return isTooShort ? [] : words;
}
