// Loads the lists of names that a version has, each file once, and only when something shows its things.
import { signal } from "@preact/signals";
import { fileOf, lookupKey } from "../../../lib/file-library.ts";
import { gameDataRoot } from "../../../lib/game-data.ts";
import { langAttributeOf } from "../../../lib/localized.ts";
import { askService, ServiceError } from "../../../lib/service.ts";
import { cdnHost } from "../../../lib/short-links-url.ts";
import type { GameFacts, KindFacts, ListSource } from "./games/facts.ts";
import { slugOf } from "./link-names.ts";
import { oncePerName } from "./once.ts";
import { type Description, linksOf, thingsInLinks } from "./service-links.ts";
import {
  fromClient,
  fromFile,
  fromNames,
  fromWords,
  isWords,
  type NamedEntry,
  type Thing,
} from "./things.ts";

const ENGLISH = "en_us";
const NOT_FOUND = 404;

/** the version does not have the file, or, like some old ones, has it with nothing in it */
const isMissing = (error: unknown) =>
  error instanceof SyntaxError || (error instanceof ServiceError && error.status === NOT_FOUND);

/** whether the key in an address is this thing's: an id, a number or the English name */
export const isKeyOf = ({ id, otherId, english }: Thing, key: string) => {
  const asked = lookupKey(key);
  return lookupKey(id) === asked || otherId === key || slugOf(english) === asked;
};

/** where a file of League's client is, in a language; its English ones are the default */
const clientUrl = (version: string, file: string, locale: string) =>
  `${gameDataRoot(version)}v1/${file}.json`.replace(
    "/global/default/",
    locale === ENGLISH ? "/global/default/" : `/global/${locale}/`,
  );

/** the lists of `version` ("val/latest"), empty until they are loaded; `asked` is the key of the thing that the
 *  address asks for */
export function createLibrary(
  version: string,
  facts: GameFacts,
  asked: () => string,
  ended: AbortSignal,
) {
  const wanted = facts.locale(version);
  const locale = signal(wanted);
  const lists = signal<ReadonlyMap<string, Thing[]>>(new Map());
  const files = new Map<string, Promise<unknown>>();

  /** a file, once; one that did not load is asked for again the next time */
  function load(url: string): Promise<unknown> {
    const file = files.get(url) ?? askService<unknown>(url, ended);
    files.set(url, file);
    file.catch((error) => {
      if (!isMissing(error)) {
        files.delete(url);
      }
    });
    return file;
  }

  /** a file in the language of the page, and in English when the version does not have that */
  async function inLanguage(urlOf: (language: string) => string) {
    try {
      return await load(urlOf(wanted));
    } catch (error) {
      if (!isMissing(error) || wanted === ENGLISH) {
        throw error;
      }
      const english = await load(urlOf(ENGLISH));
      locale.value = ENGLISH;
      return english;
    }
  }

  /** and the same one in English, for the names that people know from elsewhere */
  const inBoth = (urlOf: (language: string) => string) =>
    Promise.all([
      inLanguage(urlOf),
      load(urlOf(ENGLISH)).catch((error) => {
        if (!isMissing(error)) {
          throw error;
        }
      }),
    ]);

  /** the service's own list of the game's links */
  const loadLinks = async () =>
    linksOf((await load(`${cdnHost()}/openapi.json`)) as Description, facts.prefix);

  async function read(kind: string, source: ListSource): Promise<Thing[]> {
    if (isWords(source)) {
      const said = thingsInLinks(await loadLinks(), kind);
      return fromWords(said.length > 0 ? said : source.words);
    }
    if ("client" in source) {
      const both = await inBoth((language) => clientUrl(version, source.client, language));
      return fromClient(source, ...both);
    }
    if ("file" in source) {
      const both = await inBoth((language) => fileOf(version, source.file, language));
      return fromFile(source.file, ...both);
    }
    const [folder, word] =
      "names" in source ? ["names", source.names] : ["collectibles", source.collectibles];
    const file = await inLanguage((language) => fileOf(version, folder, language));
    return fromNames((file as { names: NamedEntry[] }).names, word);
  }

  /** the first source that the version has; an empty list when it has none */
  async function readFirst(kind: string, sources: readonly ListSource[]): Promise<Thing[]> {
    for (const source of sources) {
      try {
        return await read(kind, source);
      } catch (error) {
        if (!isMissing(error)) {
          throw error;
        }
      }
    }
    return [];
  }

  const byName = (things: Thing[]) => {
    const language = langAttributeOf(locale.value) ?? window.CD.lang;
    return [...things].sort((a, b) => a.name.localeCompare(b.name, language));
  };

  /** the list of a kind, with what it leaves out when the address asks for that */
  async function readKind(kind: string, { from, whole }: Pick<KindFacts, "from" | "whole">) {
    const things = await readFirst(kind, from);
    const key = asked();
    if (!whole || key === "" || things.some((thing) => isKeyOf(thing, key))) {
      return things;
    }
    const known = new Set(things.map(({ id }) => id));
    const others = (await readFirst(kind, [whole])).filter(({ id }) => !known.has(id));
    return [...things, ...others];
  }

  async function readList(kind: string) {
    const { isByName, ...sources }: KindFacts = facts.kinds[kind] ?? {
      from: [facts.doors[kind].from],
    };
    const things = await readKind(kind, sources);
    lists.value = new Map(lists.peek()).set(kind, isByName ? byName(things) : things);
  }

  /** loads the list of a kind, or of what leads to a part of another thing */
  const want = oncePerName(readList);

  return { locale, lists, want, load, loadLinks };
}
