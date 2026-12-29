// What changed in the page's language. The server's list of changes has names and sentences in English and
// Chinese, and the games' other languages in files next to it (words.ts).
import { riotLocale } from "../../../lib/localized.ts";
import { tftFolder } from "../../../lib/tft-old-sets.ts";
import { setLocale } from "../../../lib/tft-set.ts";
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

/** the languages with names of their own, besides English and the Chinese that is there already */
const LANGUAGES: Record<string, RegExp> = {
  lol: /^(?!en_|zh_cn)/,
  // which of these a version has is in lib/tft-set.ts
  tft: /^(?!en_|zh_cn)/,
  val: /^(?:ar_ae|de_de|es_es|es_mx|fr_fr|id_id|it_it|ja_jp|ko_kr|pl_pl|pt_br|ru_ru|th_th|tr_tr|vi_vn|zh_tw)$/,
  "2xko": /^(?:ar_ae|de_de|es_es|es_mx|fr_fr|ja_jp|ko_kr|pt_br|th_th|tr_tr)$/,
  lor: /^(?:de_de|es_es|es_mx|fr_fr|it_it|ja_jp|ko_kr|pl_pl|pt_br|ru_ru|th_th|tr_tr|vi_vn|zh_tw)$/,
};

/** Riot's name of the language to get a version's names in, "" when the list has them already; the words go
 *  by the name Vietnamese has today */
export function localeOfNames(game: string, version = "latest") {
  const locale =
    game === "tft" ? setLocale(tftFolder(version)).replace("vn_vn", "vi_vn") : riotLocale();
  return LANGUAGES[game]?.test(locale) ? locale : "";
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
