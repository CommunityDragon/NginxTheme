// The files a program on the server puts together from those of a game, cdragon/<kind>/<language>.json
// below each version: every file is loaded when something needs it, and its things are found by their ids.
import { computed, type ReadonlySignal, signal } from "@preact/signals";
import { langAttributeOf } from "./localized.ts";
import { onceEach } from "./once-each.ts";
import { askService, ServiceError } from "./service.ts";
import type { GameWord } from "./words.ts";

/** the things of each kind of file */
export type AnyLists<Lists> = { [K in keyof Lists]: { id: string }[] };

/** everything of a version, empty until it is loaded */
export interface FileLibrary<Lists extends AnyLists<Lists>> {
  /** "lor/latest" */
  version: string;
  /** what its files call it, "16.24" for lol/latest; "" until one is loaded */
  versionName: ReadonlySignal<string>;
  /** the language the version has texts in */
  locale: ReadonlySignal<string>;
  /** the texts' lang attribute when they are not in the page's language */
  lang: ReadonlySignal<string | undefined>;
  /** the files that are there */
  loaded: ReadonlySignal<ReadonlySet<keyof Lists>>;
  lists: { [K in keyof Lists]: ReadonlySignal<Lists[K]> };
  byId: { [K in keyof Lists]: ReadonlySignal<Map<string, Lists[K][number]>> };
  /** what the loaded files call the ids in them */
  words: ReadonlySignal<GameWord[]>;
  /** loads a file, once */
  want: (kind: keyof Lists) => Promise<void>;
}

/** the id as it is looked up: an address can be typed by hand */
export const lookupKey = (id: string) => id.toLowerCase();

const ENGLISH = "en_us";

/** where the file of all things of a kind is; `version` is "lor/latest" */
export const fileOf = (version: string, kind: string, locale: string) =>
  `/${version}/cdragon/${kind}/${locale}.json`;

/** what is in a file besides its things */
interface FileFacts {
  version: string;
  /** what the ids in it are called: rarities, parts; only some have them */
  words?: GameWord[];
}

/** the things of a kind and the language they are in: older versions do not have all of them */
async function loadFile<T>(version: string, kind: string, locale: string, ended: AbortSignal) {
  const load = async (language: string) => {
    const url = fileOf(version, kind, language);
    const file = await askService<FileFacts & Record<string, T>>(url, ended);
    const { version: name, words = [] } = file;
    return { things: file[kind] as T, name, words, locale: language };
  };
  try {
    return await load(locale);
  } catch (error) {
    const isMissing = error instanceof ServiceError && error.status === 404;
    if (!isMissing || locale === ENGLISH) {
      throw error;
    }
    return load(ENGLISH);
  }
}

/** makes the things of a file what a view works with */
export type Prepare<Lists> = <K extends keyof Lists & string>(
  kind: K,
  things: Lists[K],
) => Lists[K];

/** the library of a version; `kinds` are the files there are, `wanted` is the language to read them in */
export function createFileLibrary<Lists extends AnyLists<Lists>>(
  version: string,
  kinds: (keyof Lists & string)[],
  wanted: string,
  ended: AbortSignal,
  prepare: Prepare<Lists> = (_kind, things) => things,
): FileLibrary<Lists> {
  type Kind = keyof Lists & string;
  const loaded = signal<ReadonlySet<keyof Lists>>(new Set());
  const locale = signal(wanted);
  const versionName = signal("");
  const words = signal<GameWord[]>([]);
  const lists: Partial<Record<Kind, unknown>> = {};
  const byId: Partial<Record<Kind, unknown>> = {};
  const loaders: Partial<Record<Kind, () => Promise<void>>> = {};

  function addFile<K extends Kind>(kind: K) {
    const list = signal<Lists[K][number][]>([]);
    lists[kind] = list;
    byId[kind] = computed(() => new Map(list.value.map((thing) => [lookupKey(thing.id), thing])));
    loaders[kind] = async () => {
      const file = await loadFile<Lists[K]>(version, kind, wanted, ended);
      list.value = prepare(kind, file.things);
      versionName.value = file.name;
      locale.value = file.locale;
      words.value = [...words.peek(), ...file.words];
      loaded.value = new Set([...loaded.peek(), kind]);
    };
  }
  for (const kind of kinds) {
    addFile(kind);
  }

  return {
    version,
    versionName,
    locale,
    lang: computed(() => langAttributeOf(locale.value)),
    loaded,
    lists: lists as FileLibrary<Lists>["lists"],
    byId: byId as FileLibrary<Lists>["byId"],
    words,
    want: onceEach(loaders as Record<string, () => Promise<void>>) as (
      kind: keyof Lists,
    ) => Promise<void>,
  };
}

/** the things with these ids, without those the files do not have */
export const pickedIn = <T>(things: Map<string, T>, ids: Iterable<string>): T[] =>
  [...ids].flatMap((id) => things.get(lookupKey(id)) ?? []);
