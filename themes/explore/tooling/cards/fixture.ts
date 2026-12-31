// A small version of Legends of Runeterra for the tests of the cards page (src/extensions/cards/state):
// the library as it is once every file is there.
import { signal } from "@preact/signals";
import type { FileKind, Lists } from "../../src/extensions/cards/state/files.ts";
import type { Library } from "../../src/extensions/cards/state/library.ts";

export const address = { search: "" };
Object.assign(globalThis, {
  window: { CD: { lang: "en", disabledExtensions: {} } },
  location: address,
});

/** a library with these lists; the others are empty */
export function libraryOf(lists: { [K in FileKind]?: Partial<Lists[K][number]>[] }, lang?: string) {
  const list = (kind: FileKind) => (lists[kind] ?? []) as { id: string }[];
  const perKind = <T>(make: (kind: FileKind) => T) =>
    new Proxy({} as Record<string, T>, { get: (_, kind) => make(kind as FileKind) });
  return {
    version: "lor/latest",
    lang: signal(lang),
    lists: perKind((kind) => signal(list(kind))),
    byId: perKind((kind) => signal(new Map(list(kind).map((one) => [one.id.toLowerCase(), one])))),
    whole: (kind: FileKind, id: string) =>
      list(kind).find((one) => one.id.toLowerCase() === id.toLowerCase()),
    restOf: () => [],
  } as unknown as Library;
}
