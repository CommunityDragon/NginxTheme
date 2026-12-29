// The champions to pick from, with their names in the page's language: League's from the client's own
// list, those of Teamfight Tactics from the list next to its changes.
import { isOwnChampion, loadChampionList } from "../../../lib/champion-list";
import { tftChampions } from "./files";
import { nameLang, nameOf } from "./names";

/** a champion to pick */
export interface Champion {
  key: string;
  name: string;
  icon: string;
  /** what the filter looks in */
  words: string;
  /** League's, which the ids of its skins begin with */
  id?: number;
  /** the TFT set it was in, when that is not today's */
  oldSet?: number;
}

export interface ChampionList {
  list: Champion[];
  /** the names' language when it is not the page's */
  lang?: string;
}

export const loadChampions = (game: string, signal: AbortSignal) =>
  game === "tft" ? loadTftChampions(signal) : loadLolChampions();

async function loadLolChampions(): Promise<ChampionList> {
  const { champions, lang } = await loadChampionList("lol/latest");
  return { list: champions.filter(isOwnChampion), lang };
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
