// A library as it is once every file is there (src/lib/file-library), made of a few things: for the tests of
// the pages with lists. The parts of the browser that those pages read are here too.
import { signal } from "@preact/signals";

export const address = { search: "" };
Object.assign(globalThis, {
  window: { CD: { lang: "en", disabledExtensions: {} } },
  location: address,
});

/** a library with these lists; the others are empty. `versionName` is the number that latest is on */
export function libraryOf<Library>(
  version: string,
  lists: Record<string, object[]>,
  versionName = "",
) {
  const list = (kind: string) => (lists[kind] ?? []) as { id: string }[];
  const perKind = <T>(make: (kind: string) => T) =>
    new Proxy({} as Record<string, T>, { get: (_, kind) => make(kind as string) });
  return {
    version,
    versionName: signal(versionName),
    lang: signal(undefined),
    lists: perKind((kind) => signal(list(kind))),
    byId: perKind((kind) => signal(new Map(list(kind).map((one) => [one.id.toLowerCase(), one])))),
  } as unknown as Library;
}
