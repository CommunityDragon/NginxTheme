// Everything of a version that players collect, each list loaded when it is opened.
import type { Translate } from "../../../lib/dict.ts";
import { createFileLibrary, type FileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import { COLLECTION, type Collectible, nameOf } from "../../../lib/tft-collection.ts";
import { setLocale } from "../../../lib/tft-set.ts";
import { KINDS, type Kind } from "./address.ts";
import type { Lists, Look } from "./files.ts";

export type Library = FileLibrary<Lists>;

/** the lists as signals, empty until they are there */
export const createLibrary = (version: string, t: Translate, ended: AbortSignal): Library =>
  createFileLibrary<Lists>(version, KINDS, setLocale(version), ended, (kind, things) =>
    // that is how the server writes them
    looksOf(t, kind, things as unknown as Collectible[]),
  );

/** the end of the key of a level, whose number is not always that of its stars */
const LEVEL = /_tier\d+$/;

/** the levels put together, and what the game gave no name gets one */
export function looksOf(t: Translate, kind: Kind, things: Collectible[]): Look[] {
  const levels = new Map<string, Collectible[]>();
  for (const thing of things) {
    const id = lookupKey(thing.key.replace(LEVEL, ""));
    levels.set(id, [...(levels.get(id) ?? []), thing]);
  }

  return [...levels].map(([id, alike]) => {
    const sorted = alike.sort((one, other) => (one.stars ?? 0) - (other.stars ?? 0));
    const [first] = sorted;
    return {
      id,
      name: sorted.map(nameOf).find(Boolean) ?? `${t(COLLECTION[kind])} ${first.itemId}`,
      rarity: first.rarity,
      tags: first.tags,
      family: first.species ?? first.group ?? undefined,
      number: first.itemId,
      levels: sorted,
    };
  });
}

/** a level by its own key or by the number the game has for it, which other pages ask with */
export function levelWith(looks: Look[], key: string) {
  const wanted = lookupKey(key);
  for (const look of looks) {
    const level = look.levels.find(
      (one) => lookupKey(one.key) === wanted || String(one.itemId) === wanted,
    );
    if (level) {
      return { look, level };
    }
  }
  return undefined;
}

/** a text's lang attribute, undefined for the page's language: what is not translated yet is in English */
export const langOf = (library: Pick<Library, "lang">, text: string) =>
  isEnglishIn(library.lang.value ?? window.CD.lang, text) ? "en" : library.lang.value;
