// The game's own names for its regions, rarities, types and tribes, and in what language a text is.
import type { Translate } from "../../../lib/dict.ts";
import { readable } from "../../../lib/runeterra.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import { ownText, spelledOut, wordIn } from "../../../lib/words.ts";
import { type Library, pickedFrom } from "./library.ts";

const languageOf = (library: Library) => library.lang.value ?? window.CD.lang;

/** the game's name for a rarity, a type and the like; the makers' word when it has none */
export const wordFor = (library: Library, kind: string, id: string) =>
  readable(
    wordIn(library.lists.words.value, kind, id)?.name || spelledOut(id),
    languageOf(library),
  );

/** what the game's files have no names for so far: where a power is from, a kind of encounter, of adventure or of
 *  price. The page knows those that there are */
export const kindText = (
  t: Translate,
  library: Library,
  kind: "source" | "encounter" | "adventure" | "price",
  id: string,
) => ownText(t, `${kind}_${id}`) ?? wordFor(library, kind, id);

/** the words for how rare something is that a version's file can be without: of legendary boards, and of powers */
const MISSING_RARITIES: Record<string, string> = {
  legendary: "rarity_legendary",
  special: "encounter_special",
};

/** how rare something is */
export const rarityText = (t: Translate, library: Library, rarity: string) =>
  rarity in MISSING_RARITIES && !wordIn(library.lists.words.value, "rarities", rarity)
    ? t(MISSING_RARITIES[rarity])
    : wordFor(library, "rarities", rarity);

/** the names of the regions with these ids */
export const regionNames = (library: Library, ids: string[]) =>
  pickedFrom(library, "regions", ids).map(({ name }) => name);

/** a text's lang attribute, undefined for the page's language: what is not translated yet is in English */
export const langOf = (library: Library, text: string) =>
  isEnglishIn(languageOf(library), text) ? "en" : library.lang.value;
