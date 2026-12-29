// Everything of a version, each file loaded when something needs it, and its things found by their ids.
import { computed, type ReadonlySignal, signal } from "@preact/signals";
import { langAttributeOf } from "../../../lib/localized.ts";
import { onceEach } from "../../../lib/once-each.ts";
import { cardsLocale } from "../../../lib/runeterra.ts";
import { type FileKind, hasFile, type Lists, loadFile } from "./files.ts";

export type Library = ReturnType<typeof createLibrary>;

/** the id as it is looked up: an address can be typed by hand */
export const lookupKey = (id: string) => id.toLowerCase();

type Things = { [K in FileKind]: ReadonlySignal<Lists[K]> };
type ById = { [K in FileKind]: ReadonlySignal<Map<string, Lists[K][number]>> };

const FILES: FileKind[] = [
  "cards",
  "champions",
  "relics",
  "powers",
  "items",
  "adventures",
  "encounters",
  "keywords",
  "regions",
  "sets",
  "words",
];

/** the lists as signals, empty until they are there */
export function createLibrary(version: string, ended: AbortSignal) {
  /** the files that are there */
  const loaded = signal<ReadonlySet<FileKind>>(new Set());
  /** the language the version has texts in */
  const locale = signal(cardsLocale());
  const lists: Partial<Record<FileKind, unknown>> = {};
  const byId: Partial<Record<FileKind, unknown>> = {};
  const loaders: Partial<Record<FileKind, () => Promise<void>>> = {};

  function addFile<K extends FileKind>(kind: K) {
    const list = signal<Lists[K]>([] as unknown as Lists[K]);
    lists[kind] = list;
    byId[kind] = computed(
      () => new Map([...list.value].map((thing) => [lookupKey(thing.id), thing])),
    );
    loaders[kind] = async () => {
      const file = await loadFile(version, kind, ended);
      list.value = file.things;
      locale.value = file.locale;
      loaded.value = new Set([...loaded.peek(), kind]);
    };
  }
  for (const kind of FILES) {
    addFile(kind);
  }

  const want = onceEach(loaders as Record<FileKind, () => Promise<void>>);

  return {
    version,
    /** the texts' lang attribute when they are not in the page's language */
    lang: computed(() => langAttributeOf(locale.value)),
    locale,
    loaded,
    lists: lists as Things,
    byId: byId as ById,
    /** false for what the version does not have yet */
    has: (kind: FileKind) => hasFile(version, kind),
    want,
  };
}

/** the things with these ids, without those the files do not have */
export function pickedFrom<K extends FileKind>(
  library: Pick<Library, "byId">,
  kind: K,
  ids: Iterable<string>,
): Lists[K][number][] {
  const things = library.byId[kind].value as Map<string, Lists[K][number]>;
  return [...ids].flatMap((id) => things.get(lookupKey(id)) ?? []);
}

/** the thing with an id */
export const thingOf = <K extends FileKind>(
  library: Pick<Library, "byId">,
  kind: K,
  id: string | null | undefined,
): Lists[K][number] | undefined => pickedFrom(library, kind, id ? [id] : [])[0];
