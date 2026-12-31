// Everything of a version that players collect, each list loaded when it is opened.
import type { Translate } from "../../../lib/dict.ts";
import { createFileLibrary, type FileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import {
  COLLECTION,
  type ListedCollectible,
  nameOf,
  withoutLevel,
} from "../../../lib/tft-collection.ts";
import { setLocale } from "../../../lib/tft-set.ts";
import { KINDS, type Kind } from "./address.ts";
import type { Lists, Look, Whole } from "./files.ts";

export type Library = FileLibrary<Lists, Whole>;

/** the short links know each level by its key */
const keysOf = ({ levels }: Look) => levels.map(({ key }) => key);

/** the lists as signals, empty until they are there */
export const createLibrary = (version: string, t: Translate, ended: AbortSignal): Library =>
  createFileLibrary<Lists, Whole>(version, KINDS, setLocale(version), ended, {
    // that is how the server writes them
    prepare: (kind, things) => looksOf(t, kind, things as unknown as ListedCollectible[]),
    light: {
      legends: { word: COLLECTION.legends, keysOf },
      emotes: { word: COLLECTION.emotes, keysOf },
      icons: { word: COLLECTION.icons, keysOf },
    },
  });

/** the levels put together, and what the game gave no name gets one */
export function looksOf(t: Translate, kind: Kind, things: ListedCollectible[]): Look[] {
  const levels = new Map<string, ListedCollectible[]>();
  for (const thing of things) {
    const id = lookupKey(withoutLevel(thing.key));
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
