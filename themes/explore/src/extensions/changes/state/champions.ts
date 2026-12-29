// The champions to pick from, with their names in the page's language: League's from the client's own
// list, those of Teamfight Tactics from the list next to its changes.
import { gameDataRoot, lolGameDataUrl } from "../../../lib/game-data";
import { getLocalized, langAttributeOf } from "../../../lib/localized";
import { tftChampions } from "./files";
import { nameLang, nameOf } from "./names";

/** a champion to pick */
export interface Champion {
  key: string;
  name: string;
  icon: string;
  /** what the filter looks in */
  words: string;
  /** the TFT set it was in, when that is not today's */
  oldSet?: number;
}

export interface ChampionList {
  list: Champion[];
  /** the names' language when it is not the page's */
  lang?: string;
}

interface Summary {
  id: number;
  name: string;
  description?: string;
  alias: string;
  squarePortraitPath: string;
}

export const loadChampions = (game: string, signal: AbortSignal) =>
  game === "tft" ? loadTftChampions(signal) : loadLolChampions();

async function loadLolChampions(): Promise<ChampionList> {
  const latest = "lol/latest";
  const [rows, locale] = await getLocalized<Summary[]>(
    `${gameDataRoot(latest)}v1/champion-summary.json`,
  );
  const lang = langAttributeOf(locale);
  const isChinese = window.CD.lang.startsWith("zh");
  // the copies of champions for a game mode have the same names
  const list = rows
    .filter(({ id, alias }) => id > 0 && !alias.includes("_"))
    .map(({ alias, name, description = "", squarePortraitPath }) => ({
      key: alias.toLowerCase(),
      name: isChinese ? `${name} ${description}` : name,
      icon: lolGameDataUrl(latest, squarePortraitPath),
      words: `${name} ${description} ${alias}`.toLowerCase(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, lang || window.CD.lang));
  return { list, lang };
}

/** today's set first; every set has champions of its own */
async function loadTftChampions(signal: AbortSignal): Promise<ChampionList> {
  const rows = await tftChampions(signal);
  const today = rows[0]?.set;
  const list = rows.map(({ key, name, picture, patch, set }) => ({
    key,
    name: nameOf(name),
    icon: `/tft/${patch}/${picture}`,
    words: `${name.en ?? ""} ${name.zh ?? ""} ${key}`.toLowerCase(),
    oldSet: set === today ? undefined : set,
  }));
  return { list, lang: nameLang(rows[0]?.name) };
}
