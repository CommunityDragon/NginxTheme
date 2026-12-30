// The names and sentences of a patch's changes in the page's language. The server writes them down apart from
// the changes, which have English and Chinese: a file per patch and language.
import {
  type Change,
  type Entry,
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
const LISTED: Record<string, string> = {
  recipe: "items",
  traits: "traits",
  keywords: "keywords",
  regions: "regions",
  deck: "cards",
  tribes: "words",
  features: "features",
};

const named = (words: Words, key: string, text: Text = {}): Text => {
  const own = words.names[key];
  return own ? { ...text, own } : text;
};

/** everything a patch of a game changed, with the names and sentences there are */
export function withWords(game: string, patch: PatchChanges, words: Words): PatchChanges {
  const listWith = (kind: string, list: Thing[]) =>
    list.map((thing) => thingWith(words, kind, thing));

  return {
    ...patch,
    new: patch.new.map((group) => ({
      ...group,
      list: listWith(group.kind, group.list),
      ...(group.removed && { removed: listWith(group.kind, group.removed) }),
    })),
    numbers: patch.numbers.map(({ kind, entries }) => ({
      kind,
      entries: entries.map((entry) => ({
        ...entry,
        ...lookWith(words, kind, entry),
        parts: partsWith(game, words, placeOf(kind, entry), entry.parts),
      })),
    })),
  };
}

/** the history of the thing at a place ("champions/ahri"), with the words of each patch */
export const historyWithWords = (
  game: string,
  place: string,
  moments: Moment[],
  words: Record<string, Words>,
): Moment[] =>
  moments.map(({ patch, parts }) => ({
    patch,
    parts: partsWith(game, words[patch] ?? NO_WORDS, place, parts),
  }));

/** what a thing is called, and whose it is */
function lookWith(words: Words, kind: string, thing: Pick<Entry, "id" | "key" | "name" | "about">) {
  const place = placeOf(kind, thing);
  return {
    name: named(words, place, thing.name),
    ...(thing.about && { about: named(words, `${place}/about`, thing.about) }),
  };
}

const thingWith = (words: Words, kind: string, thing: Thing): Thing => ({
  ...thing,
  ...lookWith(words, kind, thing),
});

function partsWith(game: string, words: Words, place: string, parts: Part[]): Part[] {
  const keys = keysOfParts(game, place, parts);
  return parts.map((part, i) => ({
    ...part,
    name: part.name && named(words, keys[i], part.name),
    changes: part.changes.map((change) => changeWith(words, keys[i], change)),
  }));
}

/** the keys of the words of an ability, a move or a star; a second one in the same place has a number. In
 *  League abilities in the same place share their words */
function keysOfParts(game: string, place: string, parts: Part[]) {
  const seen = new Map<string, number>();
  return parts.map(({ slot, key }) => {
    const within = slot || key;
    const name = within ? `${place}/${within}` : place;
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return count > 1 && game !== "lol" ? `${name}#${count}` : name;
  });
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

  const sides = words.texts?.[change.what === "text" ? key : `${key}/${change.what}`];
  // other languages can have other sentences that changed: a side is theirs, or there is none
  return sides
    ? { ...change, from: sideWith(change.from, sides.from), to: sideWith(change.to, sides.to) }
    : change;
}

const sideWith = (side: Value, own?: string): Value => (own ? { ...(side as Text), own } : null);
