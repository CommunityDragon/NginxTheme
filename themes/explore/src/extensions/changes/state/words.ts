// The names and sentences of League's and TFT's changes in the page's language. The server writes them down
// apart from the changes, which have English and Chinese: a file per patch and language.
import {
  type Change,
  type Moment,
  type Part,
  type PatchChanges,
  placeOf,
  type Text,
  type Thing,
  type Value,
  type Words,
} from "./files.ts";

const NO_WORDS: Words = { names: {} };

/** the changes that are lists of things, and the kind those are of */
const LISTED: Record<string, string> = { recipe: "items", traits: "traits" };

const named = (words: Words, key: string, text: Text = {}): Text => {
  const own = words.names[key];
  return own ? { ...text, own } : text;
};

/** everything a patch changed, with the names and sentences there are */
export function withWords(patch: PatchChanges, words: Words): PatchChanges {
  return {
    ...patch,
    new: patch.new.map((group) => ({
      ...group,
      list: group.list.map((thing) => thingWith(words, group.kind, thing)),
    })),
    numbers: patch.numbers.map(({ kind, entries }) => ({
      kind,
      entries: entries.map((entry) => {
        const place = placeOf(kind, entry);
        return {
          ...entry,
          name: named(words, place, entry.name),
          parts: entry.parts.map((part) => partWith(words, place, part)),
        };
      }),
    })),
  };
}

/** the history of the thing at a place ("champions/ahri"), with the words of each patch */
export const historyWithWords = (
  place: string,
  moments: Moment[],
  words: Record<string, Words>,
): Moment[] =>
  moments.map(({ patch, parts }) => ({
    patch,
    parts: parts.map((part) => partWith(words[patch] ?? NO_WORDS, place, part)),
  }));

const thingWith = (words: Words, kind: string, thing: Thing): Thing => ({
  ...thing,
  name: named(words, placeOf(kind, thing), thing.name),
});

function partWith(words: Words, place: string, part: Part): Part {
  const key = part.slot ? `${place}/${part.slot}` : place;
  return {
    ...part,
    name: part.name && named(words, key, part.name),
    changes: part.changes.map((change) => changeWith(words, key, change)),
  };
}

function changeWith(words: Words, key: string, change: Change): Change {
  const listed = LISTED[change.what];
  if (listed) {
    const inList = (side: Value): Value =>
      Array.isArray(side)
        ? (side as Thing[]).map((thing) => thingWith(words, listed, thing))
        : side;
    return { ...change, from: inList(change.from), to: inList(change.to) };
  }

  const sides = change.what === "text" && words.texts?.[key];
  // other languages can have other sentences that changed: a side is theirs, or there is none
  return sides
    ? { ...change, from: sideWith(change.from, sides.from), to: sideWith(change.to, sides.to) }
    : change;
}

const sideWith = (side: Value, own?: string): Value => (own ? { ...(side as Text), own } : null);
