// The names and sentences of all that a patch changed in the page's language: a file per patch and language
// (lib/changes/words.ts has them for one thing).
import { placeOf, type Thing, type Words } from "../../../lib/changes/files.ts";
import { lookWith, partsWith, thingWith } from "../../../lib/changes/words.ts";
import type { PatchChanges } from "./files.ts";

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
