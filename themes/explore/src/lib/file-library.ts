// The files a program on the server puts together from those of a game, cdragon/<kind>/<language>.json
// below each version: every file is loaded when something needs it, and its things are found by their ids.
//
// The largest files have a light one beside them, cdragon/light-lists/<kind>/<language>.json, with what a list shows of
// each thing. A kind that is named in `light` is read from there, and everything about one thing (`whole`) comes from the
// short links when its page opens. Where a version has no light list, or the links do not answer or do not have the kind,
// it is the file with everything that is read, and `whole` finds the thing in there.
import { batch, computed, type ReadonlySignal, signal } from "@preact/signals";
import { langAttributeOf } from "./localized.ts";
import { onceByName } from "./once-each.ts";
import { askForThings } from "./one-thing.ts";
import { askService, ServiceError } from "./service.ts";
import { isLinked } from "./short-links-url.ts";
import type { GameWord } from "./words.ts";

/** the things of each kind of file; League counts some of its own */
export type AnyLists<Lists, Key = string | number> = { [K in keyof Lists]: { id: Key }[] };

type Kind<Lists> = keyof Lists & string;

/** what can be loaded: a file, or everything about one of its things, "skins/103015" */
export type Wanted<Lists> = Kind<Lists> | `${Kind<Lists>}/${string}`;

/** everything about a thing: `Whole` has the kinds of which the lists know less */
export type WholeThing<
  Lists extends AnyLists<Lists>,
  Whole,
  K extends keyof Lists,
> = K extends keyof Whole ? Whole[K] : Lists[K][number];

/** everything of a version, empty until it is loaded */
export interface FileLibrary<Lists extends AnyLists<Lists>, Whole = object> {
  /** "lor/latest" */
  version: string;
  /** what its files call it, "16.24" for lol/latest; "" until one is loaded */
  versionName: ReadonlySignal<string>;
  /** the language the version has texts in */
  locale: ReadonlySignal<string>;
  /** the texts' lang attribute when they are not in the page's language */
  lang: ReadonlySignal<string | undefined>;
  /** what is there */
  loaded: ReadonlySignal<ReadonlySet<Wanted<Lists>>>;
  lists: { [K in keyof Lists]: ReadonlySignal<Lists[K]> };
  byId: { [K in keyof Lists]: ReadonlySignal<Map<string, Lists[K][number]>> };
  /** everything about a thing, undefined as long as only its list is there */
  whole: <K extends Kind<Lists>>(kind: K, id: string) => WholeThing<Lists, Whole, K> | undefined;
  /** what its page has to want for that, besides its file */
  restOf: (kind: Kind<Lists>, id: string) => Wanted<Lists>[];
  /** what the loaded files call the ids in them */
  words: ReadonlySignal<GameWord[]>;
  /** loads something, once */
  want: (name: Wanted<Lists>) => Promise<void>;
}

/** the kind of what is wanted: "skins" of "skins/103015" */
export const kindIn = <Lists>(name: Wanted<Lists>) => name.split("/")[0] as Kind<Lists>;

/** the id as it is looked up: an address can be typed by hand */
export const lookupKey = (id: string | number) => String(id).toLowerCase();

const ENGLISH = "en_us";

/** where the file of all things of a kind is; `version` is "lor/latest" */
export const fileOf = (version: string, kind: string, locale: string) =>
  `/${version}/cdragon/${kind}/${locale}.json`;

/** what is in a file besides its things */
interface FileFacts {
  version: string;
  /** what the ids in it are called: rarities, parts; only some have them */
  words?: GameWord[];
  /** it does not have everything about its things */
  light?: boolean;
}

interface Place {
  url: string;
  locale: string;
}

/** the file in a language, and in English, as older versions do not have all of them */
const placesOf = (version: string, kind: string, locale: string): Place[] =>
  [...new Set([locale, ENGLISH])].map((one) => ({ url: fileOf(version, kind, one), locale: one }));

/** the first of the places that has a file */
async function loadFile<T>([place, ...others]: Place[], ended: AbortSignal) {
  try {
    const file = await askService<FileFacts & Record<string, T>>(place.url, ended);
    return { file, locale: place.locale };
  } catch (error) {
    const isMissing = error instanceof ServiceError && error.status === 404;
    if (!isMissing || others.length === 0) {
      throw error;
    }
    return loadFile<T>(others, ended);
  }
}

/** makes the things of a file what a view works with */
export type Prepare<Lists> = <K extends keyof Lists & string>(
  kind: K,
  things: Lists[K],
) => Lists[K];

/** a kind whose file is large enough for a light one */
export interface LightKind<Thing> {
  /** what the short links call one of its things: "skin". Without it they do not have them as the files do, and a page
   *  needs the file with everything */
  word?: string;
  /** the link that has them as the files do, when it is not "data" */
  part?: "numbers";
  /** what they know a thing by that is several there; its id is enough for all others */
  keysOf?: (thing: Thing) => string[];
}

export interface FileLibraryOptions<Lists extends AnyLists<Lists>> {
  prepare?: Prepare<Lists>;
  light?: { [K in Kind<Lists>]?: LightKind<Lists[K][number]> };
}

/** the library of a version; `kinds` are the files there are, `wanted` is the language to read them in */
export function createFileLibrary<Lists extends AnyLists<Lists>, Whole = object>(
  version: string,
  kinds: (keyof Lists & string)[],
  wanted: string,
  ended: AbortSignal,
  { prepare = (_kind, things) => things, light = {} }: FileLibraryOptions<Lists> = {},
): FileLibrary<Lists, Whole> {
  type Thing = Lists[Kind<Lists>][number];
  const loaded = signal<ReadonlySet<Wanted<Lists>>>(new Set());
  /** the kinds of which only the light list is there */
  const inPart = signal<ReadonlySet<string>>(new Set());
  /** what the short links said, by the names that it was wanted with */
  const said = signal<ReadonlyMap<string, Thing>>(new Map());
  const locale = signal(wanted);
  const versionName = signal("");
  const words = signal<GameWord[]>([]);
  const lists: Partial<Record<Kind<Lists>, unknown>> = {};
  const byId = {} as FileLibrary<Lists>["byId"];
  const adders: Partial<Record<Kind<Lists>, (places: Place[]) => Promise<void>>> = {};

  const note = (name: Wanted<Lists>) => {
    loaded.value = new Set([...loaded.peek(), name]);
  };

  function addKind<K extends Kind<Lists>>(kind: K) {
    const list = signal<Lists[K][number][]>([]);
    lists[kind] = list;
    byId[kind] = computed(() => new Map(list.value.map((thing) => [lookupKey(thing.id), thing])));
    adders[kind] = async (places) => {
      const { file, locale: found } = await loadFile<Lists[K]>(places, ended);
      const others = [...inPart.peek()].filter((one) => one !== kind);
      const isWhole = loaded.peek().has(kind) && !inPart.peek().has(kind);
      if (file.light && isWhole) {
        return; // the larger one was faster
      }
      batch(() => {
        list.value = prepare(kind, file[kind] as Lists[K]);
        inPart.value = new Set(file.light ? [...others, kind] : others);
        versionName.value = file.version;
        locale.value = found;
        if (!loaded.peek().has(kind)) {
          words.value = [...words.peek(), ...(file.words ?? [])];
          note(kind);
        }
      });
    };
  }
  for (const kind of kinds) {
    addKind(kind);
  }

  const add = (kind: Kind<Lists>, places: Place[]) => adders[kind]?.(places) ?? Promise.resolve();

  /** the file with everything */
  const addWhole = onceByName((kind: Kind<Lists>) => add(kind, placesOf(version, kind, wanted)));

  const hasLight = (kind: string) => kind in light && isLinked(version);

  async function addList(kind: Kind<Lists>) {
    if (loaded.peek().has(kind)) {
      return;
    }
    const lightPlace = { url: fileOf(version, `light-lists/${kind}`, wanted), locale: wanted };
    const places = placesOf(version, kind, wanted);
    await (hasLight(kind) ? add(kind, [lightPlace, ...places]) : addWhole(kind));
  }

  /** the thing as the short links have it */
  async function askFor(kind: Kind<Lists>, id: string) {
    const { word, part, keysOf } = light[kind] as LightKind<Thing>;
    if (!word) {
      await addWhole(kind);
      return undefined;
    }
    if (keysOf) {
      await want(kind);
    }
    const thing = byId[kind].peek().get(id);
    const keys = keysOf ? thing && keysOf(thing) : [id];
    const things =
      keys && (await askForThings<Thing>({ version, word, keys, part, locale: wanted }, ended));
    const [one] = things ? prepare(kind, things as Lists[typeof kind]) : [];
    return one && lookupKey(one.id) === id ? one : undefined;
  }

  async function addThing(kind: Kind<Lists>, id: string) {
    const name = `${kind}/${id}` as const;
    const one = await askFor(kind, id);
    if (!one) {
      await want(kind);
      if (inPart.peek().has(kind) && byId[kind].peek().has(id)) {
        await addWhole(kind);
      }
    }
    batch(() => {
      if (one) {
        said.value = new Map([...said.peek(), [name, one]]);
      }
      note(name);
    });
  }

  const want: FileLibrary<Lists>["want"] = onceByName<Wanted<Lists>>((name) => {
    const [kind, ...id] = name.split("/") as [Kind<Lists>, ...string[]];
    return id.length > 0 ? addThing(kind, id.join("/")) : addList(kind);
  });

  const whole = (kind: Kind<Lists>, id: string) => {
    const key = lookupKey(id);
    const listed = inPart.value.has(kind) ? undefined : byId[kind].value.get(key);
    return said.value.get(`${kind}/${key}`) ?? listed;
  };

  return {
    version,
    versionName,
    locale,
    lang: computed(() => langAttributeOf(locale.value)),
    loaded,
    lists: lists as FileLibrary<Lists>["lists"],
    byId,
    whole: whole as FileLibrary<Lists, Whole>["whole"],
    restOf(kind, id) {
      const isListed = loaded.value.has(kind) && !inPart.value.has(kind);
      return !hasLight(kind) || isListed || whole(kind, id) ? [] : [`${kind}/${lookupKey(id)}`];
    },
    words,
    want,
  };
}

/** the things with these ids, without those the files do not have */
export const pickedIn = <T>(things: Map<string, T>, ids: Iterable<string>): T[] =>
  [...ids].flatMap((id) => things.get(lookupKey(id)) ?? []);
