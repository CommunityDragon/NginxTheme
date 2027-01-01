// What a patch changed, part by part: new skins, champions, items … The page can show one of them alone.

import { type Entry, placeOf } from "../../../lib/changes/files";
import type { Translate } from "../../../lib/dict";
import type { Picks } from "./address";
import type { PatchChanges } from "./files";
import { goneThings, isEntryFitting } from "./fitting";
import { isOtherGame, isTopKind, titleOf } from "./other-games";

/** a part of the page: its element's id, what it is called and how much is in it */
export interface Part {
  id: string;
  name: string;
  count: number;
}

/** in the page's order */
export function partsOf(patch: PatchChanges, game: string, t: Translate): Part[] {
  const added = patch.new
    .filter(({ list }) => list.length > 0)
    .map(({ kind, list }) => ({
      kind,
      id: `new-${kind}`,
      name: titleOf(t, "new", game, kind),
      count: list.length,
    }));
  const changed = patch.numbers.map(({ kind, entries }) => ({
    id: `changed-${kind}`,
    name: titleOf(t, "changed", game, kind),
    count: entries.length,
  }));
  const gone = goneThings(patch).length;
  return [
    ...added.filter(({ kind }) => isTopKind(game, kind)),
    ...changed,
    ...added.filter(({ kind }) => !isTopKind(game, kind)),
    ...(gone ? [{ id: "gone", name: t("removed"), count: gone }] : []),
  ];
}

/** the patch with a single part of it, "" for all of them */
export function onlyPart(patch: PatchChanges, part: string): PatchChanges {
  if (part === "") {
    return patch;
  }
  const isGone = part === "gone";
  return {
    ...patch,
    new: patch.new
      .filter(({ kind }) => isGone || part === `new-${kind}`)
      .map((group) => (isGone ? { ...group, list: [] } : { ...group, removed: [] })),
    numbers: patch.numbers.filter(({ kind }) => part === `changed-${kind}`),
  };
}

/** whose history a changed thing has: the champions of League and TFT have one of their own */
export const historyOfEntry = (game: string, kind: string, entry: Entry): Partial<Picks> =>
  kind === "champions" && entry.key && !isOtherGame(game)
    ? { champion: entry.key.toLowerCase() }
    : { thing: placeOf(kind, entry) };

/** the histories of all that changed and fits, in the page's order; the rules of a match have none */
export const entriesIn = (
  game: string,
  patch: PatchChanges,
  { word, part }: { word: string; part: string },
) =>
  onlyPart(patch, part)
    .numbers.filter(({ kind }) => kind !== "rules")
    .flatMap(({ kind, entries }) =>
      entries
        .filter((entry) => isEntryFitting(entry, word))
        .map((entry) => historyOfEntry(game, kind, entry)),
    );
