// The champions with their names in the page's language.
import { gameDataRoot, lolGameDataUrl } from "../../../lib/game-data";
import { getLocalized, langAttributeOf } from "../../../lib/localized";

/** a champion of the list */
export interface Champion {
  /** its name in the files: monkeyking */
  key: string;
  /** its name in the game: Wukong */
  name: string;
  /** its title: "the Monkey King" (in Chinese the name and the title change places) */
  title: string;
  /** what the filter looks in: the name, the title and the key, in lower case */
  words: string;
  icon: string;
}

/** the champions by name, and the language of the names (undefined when it is the page's) */
export interface ChampionList {
  champions: Champion[];
  lang?: string;
}

interface Summary {
  id: number;
  name: string;
  /** its title; in Chinese this is the name and `name` the title */
  description?: string;
  alias: string;
  squarePortraitPath: string;
}

/** the champions of a patch that have sounds */
export async function loadChampions(patch: string, keys: string[]): Promise<ChampionList> {
  const url = `${gameDataRoot(patch)}v1/champion-summary.json`;
  const [rows, locale] = await getLocalized<Summary[]>(url);
  const lang = langAttributeOf(locale);
  const withSounds = new Set(keys);
  const champions = rows
    .map(({ alias, name, description, squarePortraitPath }) => ({
      key: alias.toLowerCase(),
      name,
      title: description ?? "",
      words: `${name} ${description ?? ""} ${alias}`.toLowerCase(),
      icon: lolGameDataUrl(patch, squarePortraitPath),
    }))
    .filter(({ key }) => withSounds.has(key))
    .sort((a, b) => a.name.localeCompare(b.name, lang || window.CD.lang));
  return { champions, lang };
}
