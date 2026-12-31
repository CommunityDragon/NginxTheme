// What a changed value is, by its shape: a new kind of change shows as those that are known, without its name being
// anywhere here.
import type { Change, Text, Thing, Value } from "./files.ts";
import { nameOf } from "./names.ts";

/** the parts of a recipe, the cards of a deck */
export const isThings = (side: Value): side is Thing[] =>
  Array.isArray(side) && typeof side[0] === "object";

export const isText = (side: Value): side is Text => side !== null && !Array.isArray(side);

const SENTENCES = /^(?:text|story|levelUp)$/;

/** letters; names and words are shorter */
const LONG = 40;

/** what is read, with its different words marked */
export const isSentence = ({ what, from, to }: Change) =>
  SENTENCES.test(what) || [from, to].some((side) => isText(side) && nameOf(side).length > LONG);
