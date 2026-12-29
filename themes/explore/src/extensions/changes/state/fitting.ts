// What of a patch the filter leaves: things and entries with the word in a name, in whatever language
// there is one, or in the name of who they belong to.
import type { Entry, PatchChanges, Text, Thing } from "./files";

const wordsOf = ({ own = "", en = "", zh: chinese = "" }: Text = {}) => `${own} ${en} ${chinese}`;

const fits = (words: string, filter: string) =>
  words.toLowerCase().includes(filter.trim().toLowerCase());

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
