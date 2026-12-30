// What changed in the page's language. The server's list of changes has names and sentences in English and
// Chinese, and the games' other languages in files next to it (words.ts).
import { riotLocale } from "../../../lib/localized.ts";
import { cardsLocale } from "../../../lib/runeterra.ts";
import { tftFolder } from "../../../lib/tft-old-sets.ts";
import { setLocale } from "../../../lib/tft-set.ts";
import { fightersLocale } from "../../../lib/two-xko.ts";
import { agentsLocale } from "../../../lib/valorant.ts";
import {
  changesFolder,
  type Moment,
  type PatchChanges,
  patchChanges,
  thingHistory,
  wordsOfHistory,
  wordsOfPatch,
} from "./files.ts";
import { historyWithWords, withWords } from "./words.ts";

/** the language of each game's texts; the words go by the name Vietnamese has today */
const LOCALES: Record<string, (version: string) => string> = {
  lol: () => riotLocale(),
  tft: (version) => setLocale(tftFolder(version)).replace("vn_vn", "vi_vn"),
  val: agentsLocale,
  "2xko": fightersLocale,
  lor: cardsLocale,
};

/** besides English the lists have Chinese already, which is the Traditional one in 2XKO */
const chineseIn = (game: string) => (game === "2xko" ? "zh_tw" : "zh_cn");

/** Riot's name of the language to get a version's names in, "" when the list has them already */
export function localeOfNames(game: string, version = "latest") {
  const locale = LOCALES[game]?.(version) ?? "";
  return locale.startsWith("en_") || locale === chineseIn(game) ? "" : locale;
}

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

/** all patches that changed a thing ("champions/ahri"), in the page's language where the game has it in the
 *  version the page is about */
export async function historyWithNames(
  game: string,
  version: string,
  place: string,
  signal: AbortSignal,
): Promise<Moment[]> {
  const locale = localeOfNames(game, version);
  const load = thingHistory(game, place, signal);
  if (!locale) {
    return load;
  }

  const words = wordsOfHistory(game, place, locale, signal).catch(() => ({}));
  return historyWithWords(game, place, await load, await words);
}
