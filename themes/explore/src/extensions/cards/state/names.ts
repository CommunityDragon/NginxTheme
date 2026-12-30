// The game's own names for its regions, rarities, types and tribes, and in what language a text is.
import type { Translate } from "../../../lib/dict.ts";
import { readable } from "../../../lib/runeterra.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import type { Word } from "./files.ts";
import { type Library, pickedFrom } from "./library.ts";

const languageOf = (library: Library) => library.lang.value ?? window.CD.lang;

/** the game's name for a rarity, a type and the like; its id when it has none */
export function wordFor(library: Library, kind: Word["kind"], id: string) {
  const word = library.lists.words.value.find((one) => one.kind === kind && one.id === id);
  return readable(word?.name || id, languageOf(library));
}

/** the words for how rare something is that the game's files leave out: of legendary boards, and of powers */
const MISSING_RARITIES: Record<string, string> = {
  legendary: "rarity_legendary",
  special: "encounter_special",
};

/** how rare something is */
export const rarityText = (t: Translate, library: Library, rarity: string) =>
  rarity in MISSING_RARITIES ? t(MISSING_RARITIES[rarity]) : wordFor(library, "rarities", rarity);

/** the names of the regions with these ids */
export const regionNames = (library: Library, ids: string[]) =>
  pickedFrom(library, "regions", ids).map(({ name }) => name);

/** a text's lang attribute, undefined for the page's language: what is not translated yet is in English */
export const langOf = (library: Library, text: string) =>
  isEnglishIn(languageOf(library), text) ? "en" : library.lang.value;
