// Whether a text was written anew: marking each word that differs would then be a puzzle.
import { wordDiff } from "../../../lib/word-diff.ts";

/** a text that shares less of its letters than this with the one before it is a new one */
const SHARED = 0.6;

const lettersIn = (text: string) => text.replace(/\s/g, "").length;

/** how much of both texts is the same in both: 1 is all of it */
export function sharedPart(before: string, after: string) {
  const all = lettersIn(before) + lettersIn(after);
  const same = wordDiff(before, after)
    .filter(({ kind }) => kind === "same")
    .reduce((sum, { text }) => sum + lettersIn(text), 0);
  return all === 0 ? 1 : (2 * same) / all;
}

/** both are texts, and little of the old one is in the new one */
export const isRewritten = (before: string, after: string) =>
  before !== "" && after !== "" && sharedPart(before, after) < SHARED;
