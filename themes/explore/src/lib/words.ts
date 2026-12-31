// What a game can get more of, in words and in order: a role, a rarity, a kind of pass. A view knows most of them
// by name, in every language. One that came after it was written has its name from the files or else the makers'
// own word, and stands after the others: nothing here has to be told about it.
import type { Translate } from "./dict.ts";

/** what a file calls one of the ids in it; the words of a kind are in the order of the game, if it has one */
export interface GameWord {
  /** the field that has the id: "rarity" */
  kind: string;
  id: string;
  /** empty when the game has none */
  name: string;
  icon?: string | null;
}

/** the view's own text, undefined when it has none for this key */
export function ownText(t: Translate, key: string) {
  const text = t(key);
  return text === key ? undefined : text;
}

/** "SNOW_FIGHT", which is not short for anything */
const IN_CAPITALS = /^(?=.*[A-Z]{4})[^a-z]+$/;

/** "BaseDamagePerTick" and "base_damage-per_tick" are "Base damage per tick"; a run of capitals stays: "AP ratio" */
export function spelledOut(word: string) {
  const [first = "", ...rest] = (IN_CAPITALS.test(word) ? word.toLowerCase() : word)
    .replace(/[_-]+/g, " ")
    // damage over time is one word
    .replace(/DoT(?![a-z])/g, "DOT")
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-z])(\d)/g, "$1 $2")
    .trim()
    .split(/\s+/)
    .map((part, index) => (index > 0 && /^[A-Z][a-z]+$/.test(part) ? part.toLowerCase() : part));
  return [first.charAt(0).toUpperCase() + first.slice(1), ...rest].join(" ");
}

/** the file's own word for an id */
export const wordIn = (words: GameWord[], kind: string, id: string) =>
  words.find((word) => word.kind === kind && word.id === id);

/** what an id is called: "rarity_epic" of the view, or the name in the files, or the makers' word */
export const wordFor = (t: Translate, kind: string, id: string, named?: string | null) =>
  ownText(t, `${kind}_${id}`) ?? (named || spelledOut(id));

/** the order of a kind of ids: that of the file when it has their words, else the one the view knows */
export function orderIn(words: GameWord[], kind: string, known: readonly string[]) {
  const told = words.filter((word) => word.kind === kind).map(({ id }) => id);
  return told.length > 0 ? told : known;
}

/** where an id stands in an order; one that is new comes after all others */
export function placeIn(order: readonly string[], id: string) {
  const place = order.indexOf(id);
  return place < 0 ? order.length : place;
}

/** each of the ids once, in an order; what is new comes after it */
export function inOrder(order: readonly string[], ids: Iterable<string>) {
  const there = new Set(ids);
  return [...new Set([...order, ...there])].filter((id) => there.has(id));
}
