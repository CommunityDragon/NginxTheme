// A library as it is once every file is there (src/lib/file-library), made of a few things: for the tests of
// the pages with lists. The parts of the browser that those pages read are here too.
import { signal } from "@preact/signals";
import type { Translate } from "../src/lib/dict.ts";
import type { GameWord } from "../src/lib/words.ts";

export const address = { search: "" };
Object.assign(globalThis, {
  window: { CD: { lang: "en", disabledExtensions: {} } },
  location: address,
});

/** the page's texts by their keys: "text: clip_idle". It has none for `later`, what the games got after it was
 *  written */
export const known =
  (...later: string[]): Translate =>
  (key) =>
    later.includes(key) ? key : `text: ${key}`;

/** a library with these lists; the others are empty. `versionName` is the number that latest is on, and `words`
 *  are the files' own for the ids in them */
export function libraryOf<Library>(
  version: string,
  lists: Record<string, object[]>,
  versionName = "",
  words: GameWord[] = [],
) {
  const list = (kind: string) => (lists[kind] ?? []) as { id: string }[];
  const perKind = <T>(make: (kind: string) => T) =>
    new Proxy({} as Record<string, T>, { get: (_, kind) => make(kind as string) });
  return {
    version,
    versionName: signal(versionName),
    lang: signal(undefined),
    words: signal(words),
    lists: perKind((kind) => signal(list(kind))),
    byId: perKind((kind) => signal(new Map(list(kind).map((one) => [one.id.toLowerCase(), one])))),
    whole: (kind: string, id: string) =>
      list(kind).find((one) => one.id.toLowerCase() === id.toLowerCase()),
    restOf: () => [],
  } as unknown as Library;
}
