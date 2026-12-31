// What a patch changed in the page's language. The server's list of changes has names and sentences in English and
// Chinese, and the games' other languages in files next to it (words.ts).
import { localeOfNames } from "../../../lib/changes/own-names.ts";
import { changesFolder, type PatchChanges, patchChanges, wordsOfPatch } from "./files.ts";
import { withWords } from "./words.ts";

/** what a patch or a build changed, in the page's language where the game has it */
export async function changesWithNames(
  game: string,
  patch: string,
  build: string,
  signal: AbortSignal,
): Promise<PatchChanges> {
  const locale = localeOfNames(game, patch);
  const load = patchChanges(changesFolder(game, patch, build), signal);
  // single builds of the test server have no words
  if (!locale || build) {
    return load;
  }

  // without words the changes are there all the same
  const [changes, words] = await Promise.all([
    load,
    wordsOfPatch(game, patch, locale, signal).catch(() => undefined),
  ]);
  return words ? withWords(game, changes, words) : changes;
}
