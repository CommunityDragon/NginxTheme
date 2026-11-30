// Translation for extensions (lazy chunks only; core uses CD.t with inline English so the English
// dictionary never ships on the critical path). The English strings come from en.json at build
// time through the virtual module; other locales are in CD.dictionary from the blocking script plus the lazy extension dictionary
// (CD.lazyDictionaryUrl) that core/ext/host.ts merges in before an extension activates.
import en from "virtual:cd-en";

export const t = (k: string, v?: Record<string, string | number>): string => {
  const s = window.CD.dictionary?.[k] || en[k] || k;
  return v ? window.CD.format(s, v) : s;
};

/** English fallback for strings that stay out of the shared English chunk (the game-data view
 *  words, core/view-words.ts). Kept apart from CD.dictionary so an English plural form (`.one`) never wins
 *  over the current language's `.other` in tn. */
export const enFallback = (d: Record<string, string>) => {
  for (const k in d) en[k] ??= d[k];
};

/** a number in the UI language (not the browser's), e.g. 12 345 / 12.345 / 12,345 */
const num = (n: number, o?: Intl.NumberFormatOptions): string =>
  n.toLocaleString(window.CD.lang, o);

let pr: Intl.PluralRules | undefined;
/**
 * Plural-aware translation. Plural strings are nested objects in the locale JSON:
 *   "nFiles": { "one": "{n} file", "other": "{n} files" }
 * with whatever categories Intl.PluralRules gives the language (zero/one/two/few/many/other;
 * Polish, Russian and Czech need few/many, Chinese/Japanese/Korean only other). Falls back to
 * `.other`, then to English. {n} is filled with the count formatted in the UI language.
 */
export const tn = (k: string, n: number, v?: Record<string, string | number>): string => {
  pr ??= new Intl.PluralRules(window.CD.lang);
  const c = pr.select(n);
  const L = window.CD.dictionary;
  const s =
    L?.[`${k}.${c}`] ||
    L?.[`${k}.other`] ||
    en[`${k}.${n === 1 ? "one" : "other"}`] ||
    en[`${k}.other`] ||
    k;
  return window.CD.format(s, { n: num(n), ...v });
};
