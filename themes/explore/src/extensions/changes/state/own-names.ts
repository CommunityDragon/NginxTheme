// What changed in the page's language. The server's list of changes has names in English and Chinese. League
// and TFT have the other languages in files next to it (words.ts); VALORANT, 2XKO and Legends of Runeterra
// have them in the games' own lists of names (cdragon/names).
import { riotLocale } from "../../../lib/localized.ts";
import {
  changesFolder,
  type Entry,
  type Moment,
  type NamedThing,
  namesOfPatch,
  type Part,
  type PatchChanges,
  patchChanges,
  placeOf,
  type Text,
  type Thing,
  thingHistory,
  type Value,
  wordsOfHistory,
  wordsOfPatch,
} from "./files.ts";
import { oneOf } from "./other-games.ts";
import { historyWithWords, withWords } from "./words.ts";

/** the languages with names of their own, besides English and the Chinese that is there already */
const LANGUAGES: Record<string, RegExp> = {
  lol: /^(?!en_|zh_cn)/,
  tft: /^(?:ar_ae|cs_cz|de_de|es_es|es_mx|fr_fr|hu_hu|it_it|ja_jp|ko_kr|pl_pl|pt_br|ru_ru|th_th|tr_tr|vi_vn|zh_tw)$/,
  val: /^(?:ar_ae|de_de|es_es|es_mx|fr_fr|id_id|it_it|ja_jp|ko_kr|pl_pl|pt_br|ru_ru|th_th|tr_tr|vi_vn|zh_tw)$/,
  "2xko": /^(?:ar_ae|de_de|es_es|es_mx|fr_fr|ja_jp|ko_kr|pt_br|th_th|tr_tr)$/,
  lor: /^(?:de_de|es_es|es_mx|fr_fr|it_it|ja_jp|ko_kr|pl_pl|pt_br|ru_ru|th_th|tr_tr|vi_vn|zh_tw)$/,
};

/** the games with files of words, which single builds of the test server do not have */
const WITH_WORDS = ["lol", "tft"];

/** Riot's name of the language to get names in, "" when the list has them already */
export function localeOfNames(game: string) {
  const locale = riotLocale();
  return LANGUAGES[game]?.test(locale) ? locale : "";
}

/** what a patch or a build changed, with the names in the page's language where the game has them */
export async function changesWithNames(
  game: string,
  patch: string,
  build: string,
  signal: AbortSignal,
): Promise<PatchChanges> {
  const locale = localeOfNames(game);
  const load = patchChanges(changesFolder(game, patch, build), signal);
  if (!locale || (WITH_WORDS.includes(game) && build)) {
    return load;
  }

  // without names the changes are there all the same
  if (WITH_WORDS.includes(game)) {
    const [changes, words] = await Promise.all([
      load,
      wordsOfPatch(game, patch, locale, signal).catch(() => undefined),
    ]);
    return words ? withWords(changes, words) : changes;
  }

  const namesIn = (version: string) => gameNames(`${game}/${version}`, locale, signal);
  const [changes, names] = await Promise.all([load, namesIn(patch)]);
  const hasGone = changes.new.some(({ removed = [] }) => removed.length > 0);
  return withOwnNames(changes, names, hasGone ? await namesIn(changes.previous) : readNames([]));
}

/** all patches that changed a thing ("champions/ahri"), with the names in the page's language where the
 *  game has them */
export async function historyWithNames(
  game: string,
  place: string,
  signal: AbortSignal,
): Promise<Moment[]> {
  const locale = localeOfNames(game);
  const load = thingHistory(game, place, signal);
  if (!locale) {
    return load;
  }

  if (WITH_WORDS.includes(game)) {
    const words = wordsOfHistory(game, place, locale, signal).catch(() => ({}));
    return historyWithWords(place, await load, await words);
  }

  const moments = await load;
  const names = await gameNames(`${game}/${moments[0].patch}`, locale, signal);
  return historyWithOwnNames(place, moments, names);
}

/** the game's list of names in one patch, empty when it does not load */
const gameNames = (folder: string, locale: string, signal: AbortSignal) =>
  namesOfPatch(folder, locale, signal).then(
    ({ file }) => readNames(file.names),
    () => readNames([]),
  );

/** finds a name by its kind and key */
type Names = Map<string, NamedThing>;

export const readNames = (list: NamedThing[]): Names =>
  new Map(list.map((one) => [`${one.kind}/${one.key}`, one]));

/** the text with its own name; one that is the same in English stays as it is, and marked as English */
const named = (text: Text | undefined, own?: string): Text | undefined =>
  own ? { ...text, own } : text;

/** the kind of name each part of a thing has, and whether its key begins with the thing's */
const PARTS: Record<string, { kind: string; isInside: boolean }> = {
  agents: { kind: "ability", isInside: true },
  fighters: { kind: "move", isInside: true },
  champions: { kind: "power", isInside: false },
};

/** the changes that are lists of things with names */
const LISTED: Record<string, string> = { keywords: "keyword", deck: "card" };

/** everything a version changed, with the names of that version, and those of the one before for what is
 *  gone */
export function withOwnNames(patch: PatchChanges, names: Names, before: Names): PatchChanges {
  const thingWith = (from: Names, kind: string) => (thing: Thing) => {
    const found = from.get(`${oneOf(kind)}/${thing.key}`);
    return found
      ? {
          ...thing,
          name: named(thing.name, ownName(found)) ?? {},
          about: named(thing.about, found.about),
        }
      : thing;
  };

  return {
    ...patch,
    new: patch.new.map((group) => ({
      ...group,
      list: group.list.map(thingWith(names, group.kind)),
      removed: group.removed?.map(thingWith(before, group.kind)),
    })),
    numbers: patch.numbers.map(({ kind, entries }) => ({
      kind,
      entries: entries.map((entry) => entryWith(names, kind, entry)),
    })),
  };
}

/** the history of the thing at a place ("agents/rift"), with the names of its newest patch */
export function historyWithOwnNames(place: string, moments: Moment[], names: Names): Moment[] {
  const [kind] = place.split("/");
  const own = [...names.values()].find(
    (one) => one.kind === oneOf(kind) && placeOf(kind, one) === place,
  );
  return moments.map(({ patch, parts }) => ({
    patch,
    parts: entryWith(names, kind, { key: own?.key, name: {}, parts }).parts,
  }));
}

/** "" when the game has only the English one */
const ownName = ({ name, english }: NamedThing) => (english ? name : "");

function entryWith(names: Names, kind: string, entry: Entry): Entry {
  const found = names.get(`${oneOf(kind)}/${entry.key}`);
  const parts = PARTS[kind];
  const nameOfPart = ({ key }: Part) => {
    const part = names.get(`${parts.kind}/${parts.isInside ? `${entry.key}/${key}` : key}`);
    return part && ownName(part);
  };

  return {
    ...entry,
    name: named(entry.name, found && ownName(found)) ?? {},
    about: named(entry.about, found?.about),
    parts: entry.parts.map((part) => ({
      ...part,
      name: parts && part.key ? named(part.name, nameOfPart(part)) : part.name,
      changes: part.changes.map((change) => ({
        ...change,
        from: sideWith(names, change.what, change.from),
        to: sideWith(names, change.what, change.to),
      })),
    })),
  };
}

/** the names of the things on one side of a change */
function sideWith(names: Names, what: string, side: Value): Value {
  const kind = LISTED[what];
  if (!kind || !Array.isArray(side)) {
    return side;
  }
  return (side as Thing[]).map((thing) => {
    const found = names.get(`${kind}/${thing.key}`);
    return found ? { ...thing, name: named(thing.name, ownName(found)) ?? {} } : thing;
  });
}
