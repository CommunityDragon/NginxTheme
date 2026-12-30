// The English names, by which everything is found on a page in another language too. They are loaded when somebody
// types something: the short list of all names has them.
import { effect, type ReadonlySignal, signal } from "@preact/signals";
import { fileOf } from "../../../lib/file-library.ts";
import { askService } from "../../../lib/service.ts";
import { COLLECTION } from "../../../lib/tft-collection.ts";
import type { Kind } from "./address.ts";
import type { Look } from "./files.ts";

/** a thing of cdragon/collectibles/<language>.json */
interface NamedThing {
  kind: string;
  key: string;
  /** when it is another one than the name in the file's language */
  english?: string;
}

const nameKey = (kind: string, key: string) => `${kind}/${key}`;

export interface EnglishOptions {
  version: string;
  /** the language of the lists; those in English need nothing else */
  locale: ReadonlySignal<string>;
  /** what is typed */
  text: ReadonlySignal<string>;
}

/** the names of a version, none before they are asked for */
export function createEnglish({ version, locale, text }: EnglishOptions, ended: AbortSignal) {
  const names = signal<ReadonlyMap<string, string>>(new Map());
  let isAsked = false;

  async function load() {
    isAsked = true;
    const url = fileOf(version, "collectibles", locale.peek());
    try {
      const file = await askService<{ names: NamedThing[] }>(url, ended);
      names.value = new Map(
        file.names.map(({ kind, key, english = "" }) => [nameKey(kind, key), english]),
      );
    } catch {
      // the next letter asks again
      isAsked = false;
    }
  }

  effect(() => {
    if (text.value !== "" && locale.value !== "en_us" && !isAsked) {
      load();
    }
  });

  /** "" for one that is not known, or is the same as the name on the page */
  return (kind: Kind, { levels: [{ key }] }: Look) =>
    names.value.get(nameKey(COLLECTION[kind], key)) ?? "";
}
