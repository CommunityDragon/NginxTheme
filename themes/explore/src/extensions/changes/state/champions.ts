// The champions to pick from, with their names in the page's language: League's from the client's own
// list, those of Teamfight Tactics from the list next to its changes.
import { isOwnChampion, loadChampionList } from "../../../lib/champion-list";
import { nameLang, nameOf } from "../../../lib/changes/names";
import { localeOfNames } from "../../../lib/changes/own-names";
import { folderOf } from "../../../lib/changes-url";
import { folded } from "../../../lib/fold";
import { smallPicture } from "../../../lib/small-picture";
import { namesOfPatch, tftChampions } from "./files";
import { setPageOf } from "./places";

/** a champion to pick */
export interface Champion {
  key: string;
  name: string;
  icon: string;
  /** a larger one, for a tile */
  tile: string;
  /** what the filter looks in */
  words: string;
  /** League's, which the ids of its skins begin with */
  id?: number;
  /** the TFT set it was in, when that is not today's */
  oldSet?: number;
  /** a class of that picture */
  tileLook?: string;
  /** a TFT champion's page in the last patch that had it */
  page?: string;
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
  const own = champions.filter(isOwnChampion);
  return {
    list: own.map((champion) => ({ ...champion, tile: champion.icon, tileLook: "is-framed" })),
    lang,
  };
}

/** today's set first; every set has champions of its own */
async function loadTftChampions(signal: AbortSignal): Promise<ChampionList> {
  const [rows, own] = await Promise.all([tftChampions(signal), ownTftNames(signal)]);
  const today = rows[0]?.set;
  const list = rows.map(({ key, name, picture, patch, set }) => ({
    key,
    name: own.get(name.en ?? "") ?? nameOf(name),
    icon: smallPicture(`/${folderOf("tft", patch)}/${picture}`, 80),
    tile: smallPicture(`/${folderOf("tft", patch)}/${picture}`, 320),
    page: setPageOf(folderOf("tft", patch), "champions", key),
    words: folded(`${name.en ?? ""} ${name.zh ?? ""} ${own.get(name.en ?? "") ?? ""} ${key}`),
    oldSet: set === today ? undefined : set,
  }));
  return { list, lang: own.size > 0 ? undefined : nameLang(rows[0]?.name) };
}

/** the champions' names in the page's language by their English ones, for the sets they come back in too */
async function ownTftNames(signal: AbortSignal) {
  const locale = localeOfNames("tft");
  const names = locale
    ? await namesOfPatch("tft/latest", locale, signal).then(
        ({ file }) => file.names,
        () => [],
      )
    : [];
  return new Map(
    names
      .filter(({ kind }) => kind === "champion")
      .map(({ name, english }) => [english ?? name, name]),
  );
}
