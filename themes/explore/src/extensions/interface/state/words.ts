// The words on the screens in the visitor's language, and without the marks that the game reads in them.
import { signal } from "@preact/signals";
import { readHeard } from "../../../lib/heard.ts";
import { interfaceFile } from "../../../lib/interface-url.ts";
import { langAttributeOf, riotLocale } from "../../../lib/localized.ts";
import { onceByName } from "../../../lib/once-each.ts";
import { isMissing } from "../../../lib/service.ts";
import type { TextsFile } from "./files.ts";

export type Words = ReturnType<typeof createWords>;

const ENGLISH = "en_us";

/** the texts of a folder, loaded with the first screen */
export function createWords(folder: string, ended: AbortSignal) {
  const texts = signal<Record<string, string>>({});
  const locale = signal(riotLocale() || ENGLISH);
  const read = async (name: string) => {
    const file = await readHeard<TextsFile>(interfaceFile(folder, `${name}.json`), ended);
    locale.value = name;
    texts.value = file.texts;
  };

  const load = onceByName(async (name: string) => {
    // not every patch has every language, and one without any has its screens nevertheless
    for (const one of new Set([name, ENGLISH])) {
      try {
        return await read(one);
      } catch (error) {
        if (!isMissing(error)) {
          throw error;
        }
      }
    }
  });

  return {
    texts,
    /** the texts' lang attribute when they are not in the page's language */
    lang: () => langAttributeOf(locale.value),
    load: () => load(riotLocale() || ENGLISH),
  };
}

/** a picture or a value that only a match has: "%i:gold%", "@Amount@" */
const FILLED_IN = /%i:[^%\s]+%|@[^@\s]+@/g;

/** A text as it is written on a drawn screen: with its line breaks, and with nothing where the game puts a value */
export const plainText = (text: string) =>
  text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(FILLED_IN, "")
    .replace(/[^\S\n]+/g, " ")
    .trim();
