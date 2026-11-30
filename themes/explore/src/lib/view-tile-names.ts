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
const isVowel = (letter = "") =>
  !/[йЙ]/.test(letter) && VOWEL.test(letter.normalize("NFD").charAt(0));
const isConsonant = (letter = "") => /\p{L}/u.test(letter) && !isVowel(letter);
// what a syllable can start with: one consonant, a stop before l / r (bl, kr, тр, πλ), a digraph
// (ch, ck, sch, th, dz, rz, sz, μπ, ντ, γκ), any of those after an s (st, str, ст, στ)
const ONSET =
  /^(?:[sсσ]?(?:[bcdfgkptvбвгдкптфβγδθκπτφχ][lrлрλρ]|c[hkz]|[pstgwkz]h|[sdr][zżź]|[cz]s|μπ|ντ|γκ|τ[σζ]|[κπφχ][τθ]|\p{L})|sch[lmnrw]?)$/iu;
const hyphenate = (word: string) => {
  const letters = [...word];
  const breaks = new Set<number>();
  for (let runStart = 1; runStart < letters.length; runStart++) {
    if (!isVowel(letters[runStart - 1]) || !isConsonant(letters[runStart])) continue;
    let runEnd = runStart;
    while (isConsonant(letters[runEnd])) runEnd++;
    if (isVowel(letters[runEnd])) {
      let syllableStart = runStart;
      while (
        syllableStart < runEnd - 1 &&
        !ONSET.test(letters.slice(syllableStart, runEnd).join(""))
      )
        syllableStart++;
      // no part shorter than four letters (Heimer-dinger, not Heimerdin-ger)
      if (syllableStart >= 4 && syllableStart <= letters.length - 4) breaks.add(syllableStart);
    }
    runStart = runEnd;
  }
  return letters.map((letter, i) => (breaks.has(i) ? `\u00ad${letter}` : letter)).join("");
};
/** the name with soft hyphens in each word wider than maxLetters, and a break chance after an
 *  apostrophe */
export const softHyphenate = (name: string, maxLetters: number) =>
  name
    .split(" ")
    .map((word) =>
      word
        .split("-")
        .map((part) => (widthInLetters(part) > maxLetters ? hyphenate(part) : part))
        .join("-"),
    )
    .join(" ")
    // a short Kog'Maw is too short for a hyphen, yet at the smallest size it still overflows a TFT
    // team slot by a fraction of a pixel; let it wrap after the apostrophe (Kog' / Maw) rather than
    // at an arbitrary letter
    .replace(/(\p{L}['’])(?=\p{L})/gu, "$1\u200b");
/** a letter's advance in 0.6em units, from Inter 650 (rounded up per band): counting every letter
 *  alike sized "Warwick" or "Kog'Maw" too large for a TFT team slot, where it then broke mid-word
 *  without a hyphen */
const letterWidth = (letter: string) =>
  /[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/.test(letter)
    ? 1.7
    : /[W\u0428\u0429\u042e\u0416]/.test(letter)
      ? 1.8
      : /[mwM\u041c\u039c\u043c\u044b\u0436\u0448\u0449\u044e\u0444\u03c6\u03c8\u03c9\u044a\u042b\u03a6\u03a8\u0414\u042a]/.test(
            letter,
          )
        ? 1.55
        : /[ijl\u0142I\u0399\u03b9]/.test(letter)
          ? 0.5
          : /[t'.,]/.test(letter)
            ? 0.65
            : /[fr\u0433-]/.test(letter)
              ? 0.8
              : /\p{Lu}/u.test(letter)
                ? 1.25
                : 1.05;
/** the name's width in letters: its widest word (a hyphenated one in its parts: the line can break
 *  after the hyphen), or for a name of several words the longer of its two lines where they come
 *  out shortest: sized by its longest word alone, "Νούνου και Γουίλαμπ" took three lines in a
 *  two-line tile and lost the last */
export const widthInLetters = (name: string) => {
  const words = name.match(/[^ -]*-|[^ -]+/g) ?? [name];
  const widths = words.map((word) =>
    [...word].reduce((sum, letter) => sum + letterWidth(letter), 0),
  );
  // the width of words from..to-1 on one line, a space about half a letter
  const lineWidth = (from: number, to: number) =>
    widths
      .slice(from, to)
      .reduce(
        (sum, width, i) =>
          sum + width + (from + i < to - 1 && !words[from + i].endsWith("-") ? 0.5 : 0),
        0,
      );
  let twoLines = 0;
  for (let k = 1; k < words.length; k++) {
    const longer = Math.max(lineWidth(0, k), lineWidth(k, words.length));
    twoLines = k === 1 || longer < twoLines ? longer : twoLines;
  }
  return Math.max(...widths, twoLines);
};
