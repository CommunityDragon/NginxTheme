// CD.t, CD.format and CD.tn: the dictionary (CD.dictionary, set by the language's script) with an English fallback.
import { CD } from "./cd";
import { lang } from "./locale";

export const t = (k: string, en: string) => CD.dictionary?.[k] || en;
export const f = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
let pr: Intl.PluralRules | undefined;
// plural: k.<Intl.PluralRules category> (k.one, k.few…), then k.other, then the English pair
export const tn = (k: string, n: number, one: string, other: string) => {
  const L = CD.dictionary || {};
  pr ||= new Intl.PluralRules(lang);
  return f(L[`${k}.${pr.select(n)}`] || L[`${k}.other`] || (n === 1 ? one : other), {
    n: n.toLocaleString(lang),
  });
};
