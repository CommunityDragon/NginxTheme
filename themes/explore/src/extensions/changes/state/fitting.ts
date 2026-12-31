// What of a patch the filter leaves: things and entries with the word in a name, in whatever language
// there is one, or in the name of who they belong to.

import type { Entry, Text, Thing } from "../../../lib/changes/files";
import { folded } from "../../../lib/fold.ts";
import { nearestName, spelled } from "../../../lib/nearest-name.ts";
import type { PatchChanges } from "./files";

const wordsOf = ({ own = "", en = "", zh: chinese = "" }: Text = {}) => `${own} ${en} ${chinese}`;

const fits = (words: string, filter: string) => folded(words).includes(folded(filter.trim()));

export const isThingFitting = ({ name, about, champion = "" }: Thing, filter: string) =>
  fits(`${wordsOf(name)} ${wordsOf(about)} ${champion}`, filter);

export const isEntryFitting = ({ name, about, key = "" }: Entry, filter: string) =>
  fits(`${wordsOf(name)} ${wordsOf(about)} ${key}`, filter);

/** what is gone, whatever it is, in the order of the kinds */
export const goneThings = (patch: PatchChanges, filter = "") =>
  patch.new.flatMap(({ kind, removed = [] }) =>
    removed.filter((thing) => isThingFitting(thing, filter)).map((thing) => ({ kind, thing })),
  );

/** whether anything at all is left */
export const isAnythingFitting = (patch: PatchChanges, filter = "") =>
  patch.new.some(({ list }) => list.some((thing) => isThingFitting(thing, filter))) ||
  patch.numbers.some(({ entries }) => entries.some((entry) => isEntryFitting(entry, filter))) ||
  goneThings(patch, filter).length > 0;

/** a name in the patch that is nearly what was typed, when nothing at all is left; "" for none */
export function nearestIn(patch: PatchChanges, filter: string) {
  if (isAnythingFitting(patch, filter)) {
    return "";
  }
  const things: { name?: Text; about?: Text }[] = [
    ...patch.numbers.flatMap(({ entries }) => entries),
    ...patch.new.flatMap(({ list, removed = [] }) => [...list, ...removed]),
  ];
  const names = things
    .flatMap(({ name, about }) => [name, about])
    .flatMap((text) => [text?.own, text?.en, text?.zh]);
  return nearestName(filter, names.filter((name) => name !== undefined).map(spelled));
}
