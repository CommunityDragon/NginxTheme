// CD.t, CD.format and CD.tn: the dictionary (CD.dictionary, set by the language's script) with an
// English fallback.
import { CD } from "./cd";
import { lang } from "./locale";

/** the key's translation, or the English text when the dictionary lacks it (or there is none) */
export const t = (key: string, english: string) => CD.dictionary?.[key] || english;
/** the template with each {name} replaced by values[name] ("" when missing) */
export const format = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""));
let pluralRules: Intl.PluralRules | undefined;
/** a plural string: key.<Intl.PluralRules category> (key.one, key.few…), then key.other, then the
 *  English pair; {n} is the count in the UI language */
export const tn = (key: string, count: number, one: string, other: string) => {
  const dictionary = CD.dictionary || {};
  pluralRules ||= new Intl.PluralRules(lang);
  return format(
    dictionary[`${key}.${pluralRules.select(count)}`] ||
      dictionary[`${key}.other`] ||
      (count === 1 ? one : other),
    {
      n: count.toLocaleString(lang),
    },
  );
};
