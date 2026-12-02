// Translation for extensions (lazy chunks only; core uses CD.t with inline English so the English
// dictionary never ships on the critical path). The English strings come from en.json at build
// time through the virtual module; other locales are in CD.dictionary from the blocking script plus
// the lazy extension dictionary (CD.lazyDictionaryUrl) that core/ext/lazy-dict.ts merges in before
// an extension starts.
import english from "virtual:cd-en";

/** the key's string in the UI language, else English, else the key; {name} placeholders filled */
export const t = (key: string, values?: Record<string, string | number>): string => {
  const text = window.CD.dictionary?.[key] || english[key] || key;
  return values ? window.CD.format(text, values) : text;
};

/** English fallback for strings that stay out of the shared English chunk (the game-data view
 *  words, core/ext/words.ts). Kept apart from CD.dictionary so an English plural form (`.one`)
 *  never wins over the current language's `.other` in tn. */
export const enFallback = (strings: Record<string, string>) => {
  for (const key in strings) {
    english[key] ??= strings[key];
  }
};

/** a number in the UI language (not the browser's), e.g. 12 345 / 12.345 / 12,345 */
const formatCount = (count: number, options?: Intl.NumberFormatOptions): string =>
  count.toLocaleString(window.CD.lang, options);

let pluralRules: Intl.PluralRules | undefined;

/**
 * Plural-aware translation. Plural strings are nested objects in the locale JSON:
 *   "nFiles": { "one": "{n} file", "other": "{n} files" }
 * with whatever categories Intl.PluralRules gives the language (zero/one/two/few/many/other;
 * Polish, Russian and Czech need few/many, Chinese/Japanese/Korean only other). Falls back to
 * `.other`, then to English. {n} is filled with the count formatted in the UI language.
 */
export const tn = (
  key: string,
  count: number,
  values?: Record<string, string | number>,
): string => {
  pluralRules ??= new Intl.PluralRules(window.CD.lang);
  const category = pluralRules.select(count);
  const dictionary = window.CD.dictionary;
  const template =
    dictionary?.[`${key}.${category}`] ||
    dictionary?.[`${key}.other`] ||
    english[`${key}.${count === 1 ? "one" : "other"}`] ||
    english[`${key}.other`] ||
    key;
  return window.CD.format(template, { n: formatCount(count), ...values });
};
