// Whether a text was written anew: marking each word that differs would then be a puzzle.
import { wordDiff } from "../../../lib/word-diff.ts";

/** a text that shares less of its letters than this with the one before it is a new one */
const SHARED = 0.6;

const lettersIn = (text: string) => text.replace(/\s/g, "").length;

/** both are texts, and little of the old one is in the new one */
export function isRewritten(before: string, after: string) {
  const all = lettersIn(before) + lettersIn(after);
  if (!before || !after) {
    return false;
  }

  const same = wordDiff(before, after)
    .filter(({ kind }) => kind === "same")
    .reduce((sum, { text }) => sum + lettersIn(text), 0);
  return (2 * same) / all < SHARED;
}
