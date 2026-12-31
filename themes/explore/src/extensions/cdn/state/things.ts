// The things that have links, from the lists of names that the site has of each version, and how to find one.
import {
  betterFit,
  type Fit,
  type Folded,
  fitOf,
  fold,
  partOf,
  searchFit,
  WORDS,
  wordsOf,
} from "../../../lib/name-fit.ts";
import type { ClientList, Data, ListSource } from "./games/facts.ts";

/** something with links */
export interface Thing {
  /** by which its page is found: "wushu", "3089" */
  id: string;
  /** another one that people have: a champion's number */
  otherId?: string;
  name: string;
  /** the same as `name` in English */
  english: string;
  search?: string[];
  /** what it belongs to: an agent's role, the weapon of a skin */
  about: string;
  /** the path of a small picture below the version's folder, "" without one */
  icon: string;
}

/** one entry of cdragon/names and cdragon/collectibles */
export interface NamedEntry {
  kind: string;
  key: string;
  /** an ability's, whose key is that of its champion */
  slot?: string;
  name: string;
  english?: string;
  search?: string[];
  about?: string;
  icon?: string;
  /** of a legend or a boom of Teamfight Tactics, whose levels have one name */
  stars?: number;
}

export const fromNames = (names: NamedEntry[], kind: string): Thing[] =>
  names
    .filter((entry) => entry.kind === kind)
    .map(({ key, slot, name, english, search, about, icon, stars = 0 }) => ({
      id: slot ? `${key}/${slot}` : key,
      name,
      english: english ?? name,
      ...(search && { search }),
      about: about ?? "★".repeat(stars),
      icon: icon ?? "",
    }));

const CLIENT_ASSETS = /^\/?lol-game-data\/assets\//i;
const CLIENT_FOLDER = "plugins/rcp-be-lol-game-data/global/default/";

/** a path that a file has, below the version's folder: League's client has its own way to write them */
export const pathOf = (path: string) =>
  CLIENT_ASSETS.test(path)
    ? path.replace(CLIENT_ASSETS, CLIENT_FOLDER).toLowerCase()
    : path.replace(/^\//, "");

/** what is at "skins.0.name" in some data, undefined when there is nothing */
export function valueAt(data: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>((value, name) => (value as Data | null | undefined)?.[name], data);
}

export function textAt(data: unknown, path: string | undefined) {
  const value = path === undefined ? undefined : valueAt(data, path);
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

/** the rows of a file: a list, or an object by id, of which each can have several */
function rowsOf(file: unknown, at?: string): Data[] {
  const rows = at === undefined ? file : valueAt(file, at);
  if (Array.isArray(rows)) {
    return rows as Data[];
  }
  return Object.entries((rows ?? {}) as Record<string, Data | Data[]>).flatMap(([id, row]) =>
    Array.isArray(row) ? row : [{ id, ...row }],
  );
}

/** a list of League's client; the same one in English has the names beside those of the page's language */
export function fromClient(list: ClientList, file: unknown, english: unknown): Thing[] {
  const { at, id = "id", otherId, name = "name", about, icon, only = () => true } = list;
  const nameIn = (row: Data | undefined) => textAt(row, name) || textAt(row, "name");
  const inEnglish = new Map(rowsOf(english, at).map((row) => [textAt(row, id), nameIn(row)]));

  const things = new Map<string, Thing>();
  for (const row of rowsOf(file, at)) {
    const key = textAt(row, id);
    if (key === "" || !only(key) || things.has(key)) {
      continue;
    }
    things.set(key, {
      id: key,
      otherId: textAt(row, otherId) || undefined,
      name: nameIn(row) || key,
      english: inEnglish.get(key) || nameIn(row) || key,
      about: textAt(row, about),
      icon: pathOf(textAt(row, icon)),
    });
  }
  return [...things.values()];
}

/** the things of a file of their own, which has the pictures in the fields that are named here */
const ICON_FIELDS = ["icon", "picture", "square", "circle", "minimapIcon"];

/** cdragon/regions/<language>.json: { regions: [ … ] } */
export function fromFile(kind: string, file: unknown, english: unknown): Thing[] {
  const names = new Map(
    rowsOf(english, kind).map((row) => [textAt(row, "id"), textAt(row, "name")]),
  );
  return rowsOf(file, kind).map((row) => {
    const id = textAt(row, "id");
    const name = textAt(row, "name") || id;
    const icon = ICON_FIELDS.map((field) => textAt(row, field)).find((path) => path !== "");
    return { id, name, english: names.get(id) || name, about: "", icon: icon ?? "" };
  });
}

/** the words of a link are their own names: "rift-herald" is "Rift herald" */
export const fromWords = (words: readonly string[]): Thing[] =>
  words.map((word) => {
    const name = word.charAt(0).toUpperCase() + word.slice(1).replaceAll("-", " ");
    return { id: word, name, english: name, about: "", icon: "" };
  });

export const isWords = (source: ListSource): source is { words: readonly string[] } =>
  "words" in source;

/** a thing, ready to be looked through */
interface Entry {
  thing: Thing;
  name: Folded;
  english: Folded;
  aliases?: string[];
  about: Folded;
}

const entries = new WeakMap<Thing[], Entry[]>();

/** each list is made ready once */
function entriesOf(things: Thing[]) {
  const ready =
    entries.get(things) ??
    things.map((thing) => ({
      thing,
      name: fold(thing.name),
      english: fold(thing.english),
      aliases: thing.search?.map((word) => fold(word).text),
      about: fold(thing.about),
    }));
  entries.set(things, ready);
  return ready;
}

/** a thing that fits what is typed; the lowest rank is best */
export interface Found {
  thing: Thing;
  rank: number;
}

/** an id is typed whole: "3089", "01pz040", "103" */
const isId = ({ id, otherId }: Thing, asked: string) =>
  fold(id).text === asked || otherId === asked;

/** "ahri charm": a part of what it belongs to and a part of its name */
function sharedFit({ name, about }: Entry, words: string[]): Fit | undefined {
  const others = words.filter((word) => !partOf(about, word));
  const isShared = others.length > 0 && others.length < words.length;
  const fits = isShared && others.every((word) => partOf(name, word));
  return fits ? { rank: WORDS, parts: [] } : undefined;
}

/** the things whose name fits, the best first; all of them while nothing is typed */
export function findIn(things: Thing[], text: string): Found[] {
  const words = wordsOf(text);
  if (words.length === 0) {
    return text.trim() === ""
      ? things.map((thing) => ({ thing, rank: 0 }))
      : byIdOnly(things, text);
  }
  const asked = words.join("");
  return entriesOf(things)
    .flatMap((entry) => {
      const fit = isId(entry.thing, asked)
        ? { rank: 0 }
        : (betterFit(
            betterFit(fitOf(entry.name, words), fitOf(entry.english, words)),
            searchFit(entry.aliases, words),
          ) ?? sharedFit(entry, words));
      return fit ? [{ thing: entry.thing, rank: fit.rank }] : [];
    })
    .sort((a, b) => a.rank - b.rank || a.thing.name.length - b.thing.name.length);
}

/** a single letter or digit is too short for a name */
const byIdOnly = (things: Thing[], text: string): Found[] =>
  things.filter((thing) => isId(thing, fold(text).text)).map((thing) => ({ thing, rank: 0 }));
