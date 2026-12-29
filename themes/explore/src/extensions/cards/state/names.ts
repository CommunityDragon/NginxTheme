// The game's own names for its regions, rarities, types and tribes, and in what language a text is.
import type { Word } from "./files.ts";
import { type Library, pickedFrom } from "./library.ts";

/** "SEA MONSTER" is "Sea monster" in the middle of other text; a name in small letters stays as it is */
export function readable(name: string, lang: string) {
  const isLoud = name === name.toLocaleUpperCase(lang) && name !== name.toLocaleLowerCase(lang);
  return isLoud ? name.slice(0, 1) + name.slice(1).toLocaleLowerCase(lang) : name;
}

const languageOf = (library: Library) => library.lang.value ?? window.CD.lang;

/** the game's name for a rarity, a type and the like; its id when it has none */
export function wordFor(library: Library, kind: Word["kind"], id: string) {
  const word = library.lists.words.value.find((one) => one.kind === kind && one.id === id);
  return readable(word?.name || id, languageOf(library));
}

/** the names of the regions with these ids */
export const regionNames = (library: Library, ids: string[]) =>
  pickedFrom(library, "regions", ids).map(({ name }) => name);

const ASIAN = /^(?:zh|ja|ko)/;
const ASIAN_LETTER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const LATIN_LETTER = /\p{Script=Latin}/u;

/** a text's lang attribute, undefined for the page's language: what is not translated yet is in English */
export function langOf(library: Library, text: string) {
  const lang = languageOf(library);
  const isEnglish = ASIAN.test(lang) && LATIN_LETTER.test(text) && !ASIAN_LETTER.test(text);
  return isEnglish ? "en" : library.lang.value;
}
