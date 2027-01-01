// League's champions with their names in the page's language, for the views with a list of them.
import { folded } from "./fold";
import { gameDataRoot, lolGameDataUrl } from "./game-data";
import { getLocalized, langAttributeOf } from "./localized";

/** a champion of the list */
export interface ListedChampion {
  /** its number: the ids of its skins begin with it */
  id: number;
  /** its name in the files, in lower case: monkeyking */
  key: string;
  /** its name in the game: Wukong */
  name: string;
  /** "the Monkey King" */
  title: string;
  /** what a filter looks in: the name, the title and the key, folded (./fold) */
  words: string;
  icon: string;
  /** "mage", "support" */
  roles: string[];
}

/** the champions by name, and the language of the names (undefined when it is the page's) */
export interface ChampionList {
  champions: ListedChampion[];
  lang?: string;
}

interface Summary {
  id: number;
  name: string;
  /** its title */
  description?: string;
  alias: string;
  squarePortraitPath: string;
  roles?: string[];
}

const SWAPPED_LOCALE = "zh_cn";

/** the client in China calls Ahri 九尾妖狐 and has 阿狸 as her title: a name and a title as players have them */
export const asPlayersSay = (locale: string, name: string, title = ""): [string, string] =>
  locale === SWAPPED_LOCALE && title !== "" ? [title, name] : [name, title];

/** every champion of a patch, also the copies some modes have of them ("jade_ahri") */
export async function loadChampionList(patch: string): Promise<ChampionList> {
  const url = `${gameDataRoot(patch)}v1/champion-summary.json`;
  const [rows, locale] = await getLocalized<Summary[]>(url);
  const lang = langAttributeOf(locale);
  const champions = rows
    .filter(({ id }) => id > 0)
    .map(({ id, alias, name, description = "", squarePortraitPath, roles = [] }) => {
      const [ownName, title] = asPlayersSay(locale, name, description);
      return {
        id,
        key: alias.toLowerCase(),
        name: ownName,
        title,
        words: folded(`${name} ${description} ${alias}`),
        icon: lolGameDataUrl(patch, squarePortraitPath),
        roles,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, lang || window.CD.lang));
  return { champions, lang };
}

/** whether it is the champion itself, not a mode's copy of it */
export const isOwnChampion = ({ key }: ListedChampion) => !key.includes("_");
