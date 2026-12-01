// A tile's name (champion grid, TFT unit pool), set to fit its tile: smaller so a long word holds
// one line (--w: the longest word's width in letters, a CJK one about two). Only a word too long
// for the narrowest tile even at the smallest size (wider than `maxLetters` letters) takes
// hyphens, one per run of consonants between two vowels, before the letters a syllable can start
// with (Fiddle-sticks, Kluft-krabbler, Dornen-rücken, Argogran-chio, остро-клюв), where the browser
// has no hyphenation for the language, instead of breaking at any letter with none. A word that
// fits takes none: a hyphen there let the line fill up to it ("Mama Sch-nabel") where the whole
// word fits the next line.

// a vowel by its base letter (ą, ę, ő, ё and ά count), save the Cyrillic short й
const VOWEL = /[aeiouyæøœıаеиоуыэюяіїєαεηιουω]/i;
const SHORT_I = /[йЙ]/;

// what a syllable can start with: one consonant, a stop before l / r (bl, kr, тр, πλ), a digraph
// (ch, ck, sch, th, dz, rz, sz, μπ, ντ, γκ), any of those after an s (st, str, ст, στ)
const ONSET =
  /^(?:[sсσ]?(?:[bcdfgkptvбвгдкптфβγδθκπτφχ][lrлрλρ]|c[hkz]|[pstgwkz]h|[sdr][zżź]|[cz]s|μπ|ντ|γκ|τ[σζ]|[κπφχ][τθ]|\p{L})|sch[lmnrw]?)$/iu;

/** no part shorter than four letters (Heimer-dinger, not Heimerdin-ger) */
const MIN_PART = 4;
const SOFT_HYPHEN = "­";

/**
 * A letter's advance in 0.6em units, from Inter 650 (rounded up per band); the first band that
 * holds the letter counts. Counting every letter alike sized "Warwick" or "Kog'Maw" too large for a
 * TFT team slot, where it then broke mid-word without a hyphen.
 */
const LETTER_BANDS: [letters: RegExp, width: number][] = [
  [/[ᄀ-ᇿ⺀-꓏가-힯豈-﫿＀-￯]/, 1.7],
  [/[WШЩЮЖ]/, 1.8],
  [/[mwMМΜмыжшщюфφψωъЫΦΨДЪ]/, 1.55],
  [/[ijlłIΙι]/, 0.5],
  [/[t'.,]/, 0.65],
  [/[frг-]/, 0.8],
  [/\p{Lu}/u, 1.25],
];

/** any other letter */
const LETTER_WIDTH = 1.05;
/** a space between two words on one line: about half a letter */
const SPACE_WIDTH = 0.5;

/** the name with soft hyphens in each word wider than maxLetters, and a break chance after an
 *  apostrophe */
export function softHyphenate(name: string, maxLetters: number) {
  return (
    name
      .split(" ")
      .map((word) =>
        word
          .split("-")
          .map((part) => (widthInLetters(part) > maxLetters ? hyphenate(part) : part))
          .join("-"),
      )
      .join(" ")
      // a short Kog'Maw is too short for a hyphen, yet at the smallest size it still overflows a
      // TFT team slot by a fraction of a pixel; let it wrap after the apostrophe (Kog' / Maw)
      // rather than at an arbitrary letter
      .replace(/(\p{L}['’])(?=\p{L})/gu, "$1​")
  );
}

/** the word with a soft hyphen before the syllable in each run of consonants between two vowels */
function hyphenate(word: string) {
  const letters = [...word];
  const breaks = new Set<number>();
  for (let runStart = 1; runStart < letters.length; runStart++) {
    if (!isVowel(letters[runStart - 1]) || !isConsonant(letters[runStart])) {
      continue;
    }
    let runEnd = runStart;
    while (isConsonant(letters[runEnd])) {
      runEnd++;
    }
    if (isVowel(letters[runEnd])) {
      const start = syllableStart(letters, runStart, runEnd);
      const isLongEnough = start >= MIN_PART && start <= letters.length - MIN_PART;
      if (isLongEnough) {
        breaks.add(start);
      }
    }
    runStart = runEnd;
  }
  return letters.map((letter, i) => (breaks.has(i) ? `${SOFT_HYPHEN}${letter}` : letter)).join("");
}

/** where the syllable after the consonants runStart..runEnd-1 starts: the longest onset, at least
 *  the last consonant */
function syllableStart(letters: string[], runStart: number, runEnd: number) {
  let start = runStart;
  while (start < runEnd - 1 && !ONSET.test(letters.slice(start, runEnd).join(""))) {
    start++;
  }
  return start;
}

function isVowel(letter = "") {
  return !SHORT_I.test(letter) && VOWEL.test(letter.normalize("NFD").charAt(0));
}

function isConsonant(letter = "") {
  return /\p{L}/u.test(letter) && !isVowel(letter);
}

/** the name's width in letters: its widest word (a hyphenated one in its parts: the line can break
 *  after the hyphen), or for a name of several words the longer of its two lines where they come
 *  out shortest: sized by its longest word alone, "Νούνου και Γουίλαμπ" took three lines in a
 *  two-line tile and lost the last */
export function widthInLetters(name: string) {
  const words = name.match(/[^ -]*-|[^ -]+/g) ?? [name];
  const widths = words.map((word) =>
    [...word].reduce((sum, letter) => sum + letterWidth(letter), 0),
  );
  // the width of words from..to-1 on one line
  const lineWidth = (from: number, to: number) =>
    widths.slice(from, to).reduce((sum, width, i) => {
      const isSpaced = from + i < to - 1 && !words[from + i].endsWith("-");
      return sum + width + (isSpaced ? SPACE_WIDTH : 0);
    }, 0);
  let twoLines = 0;
  for (let k = 1; k < words.length; k++) {
    const longer = Math.max(lineWidth(0, k), lineWidth(k, words.length));
    if (k === 1 || longer < twoLines) {
      twoLines = longer;
    }
  }
  return Math.max(...widths, twoLines);
}

function letterWidth(letter: string) {
  for (const [letters, width] of LETTER_BANDS) {
    if (letters.test(letter)) {
      return width;
    }
  }
  return LETTER_WIDTH;
}
