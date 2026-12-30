// What the numbers are called: the page has words of its own for those that every player knows, in every language.
// All others have the name of the files, which is in English or Chinese.
import type { Translate } from "../../../lib/dict.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import type { NumberChange } from "./number-files.ts";

/** a name, and its lang attribute when it is not in the page's language */
export interface NumberName {
  name: string;
  lang?: string;
}

/** the page's own word for a key */
function ownWord(t: Translate, key: string) {
  const id = `n_${key}`;
  const word = t(id);
  return word === id ? undefined : word;
}

/** whether a name of the files is in the page's language */
function isAtHome(name: string) {
  const { lang } = window.CD;
  return lang.startsWith("en") || (lang.startsWith("zh") && !isEnglishIn(lang, name));
}

export function numberName(
  t: Translate,
  { key, name }: Pick<NumberChange, "key" | "name">,
): NumberName {
  const own = ownWord(t, key);
  return own === undefined ? { name, lang: isAtHome(name) ? undefined : "en" } : { name: own };
}
