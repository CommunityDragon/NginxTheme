// The history of a thing in the page's language. The server has names and sentences in English and Chinese, and the
// games' other languages in files next to it (words.ts).
import { riotLocale } from "../localized.ts";
import { cardsLocale } from "../runeterra.ts";
import { tftFolder } from "../tft-old-sets.ts";
import { setLocale } from "../tft-set.ts";
import { fightersLocale } from "../two-xko.ts";
import { agentsLocale } from "../valorant.ts";
import { type Moment, wordsOfHistory } from "./files.ts";
import { historyWithWords } from "./words.ts";

/** the language of each game's texts; the words go by the name Vietnamese has today */
const LOCALES: Record<string, (version: string) => string> = {
  lol: () => riotLocale(),
  tft: (version) => setLocale(tftFolder(version)).replace("vn_vn", "vi_vn"),
  val: agentsLocale,
  "2xko": fightersLocale,
  lor: cardsLocale,
};

/** Riot's name of the language to get a version's names in, "" when the list has them already */
export function localeOfNames(game: string, version = "latest") {
  const locale = LOCALES[game]?.(version) ?? "";
  return locale.startsWith("en_") || locale === "zh_cn" ? "" : locale;
}

/** whose history it is: the thing at a place ("champions/ahri") */
export interface HistoryOf {
  game: string;
  /** the one the page is about */
  version: string;
  place: string;
}

/** all patches that changed a thing, in the page's language where the game has it in the version */
export async function momentsWithNames(
  { game, version, place }: HistoryOf,
  load: Moment[] | Promise<Moment[]>,
  signal: AbortSignal,
): Promise<Moment[]> {
  const locale = localeOfNames(game, version);
  if (!locale) {
    return load;
  }

  const words = wordsOfHistory(game, place, locale, signal).catch(() => ({}));
  return historyWithWords(game, place, await load, await words);
}
