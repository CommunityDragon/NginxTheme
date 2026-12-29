// The language of a game's text on a page in a language of Asia, where the game has some of them in English.

const ASIAN = /^(?:zh|ja|ko|th)/;

const ASIAN_LETTER =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;

const LATIN_LETTER = /\p{Script=Latin}/u;

/** whether a text is in English although it should be in the language */
export const isEnglishIn = (language: string, text: string) =>
  ASIAN.test(language) && LATIN_LETTER.test(text) && !ASIAN_LETTER.test(text);
