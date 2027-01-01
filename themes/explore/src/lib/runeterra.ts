// Where Legends of Runeterra's cards and The Path of Champions are (src/extensions/cards), for the pages
// that link to them, and the language of their texts.

import { localeIn } from "./game-language.ts";
import { viewRoot } from "./view-root.ts";

/** the versions that have them; the extension's manifest has the same list */
const VERSIONS = /^lor\/(?:latest|1\.1[1-9]\.\d+|[2-9]\.\d+\.\d+|\d{2,}\.\d+\.\d+)$/;

/** whether the version ("lor/latest") has them and the visitor did not turn the page off */
export const hasCards = (version: string) =>
  VERSIONS.test(version) && !window.CD.disabledExtensions.cards;

/** the page of one of them: ("lor/latest", "relic", "R0006") */
export const cardsPageUrl = (version: string, kind: string, key: string) =>
  `${viewRoot(version)}?view=cards&${kind}=${encodeURIComponent(key)}`;

/** the languages of the site that Legends of Runeterra has had texts in for long, besides English */
const WITH_TEXTS =
  /^(?:de_de|es_es|es_mx|fr_fr|it_it|ja_jp|ko_kr|pl_pl|pt_br|ru_ru|th_th|tr_tr|vi_vn|zh_cn|zh_tw)$/;

/** Riot's name of the language the texts are in */
export const cardsLocale = () => localeIn("lor", WITH_TEXTS);

/** the tiles of guardians and boards, twice as wide as high (components/ArtTile) */
export const WIDE_TILE = { width: 158, ratio: 1 / 2, look: "art-tile is-wide" };

/** the pictures of a guardian and a board: paths, or null for what it does not have */
interface Pictures {
  picture: string | null;
  portrait?: string | null;
  background: string | null;
  pictures: string[];
}

/** the picture that shows most of one; some boards have none of a match */
export const LARGE_PICTURE = {
  guardian: ({ portrait, picture }: Pictures) => portrait ?? picture,
  board: ({ pictures, background, picture }: Pictures) => pictures[0] ?? background ?? picture,
};

const DAY_MS = 86_400_000;
/** more days than there are since 1970 */
const FAR = 1e6;

/** the order of what players collect: the newest first, then what has no day; what nobody can own comes
 *  after all others */
export const newestFirst = (thing: { released: string | null; isCollectible: boolean }) =>
  (thing.isCollectible ? 0 : 2 * FAR) +
  (thing.released ? -Date.parse(thing.released) / DAY_MS : FAR);

/** "23 Nov 2021" of 2021-11-23, as the visitor's language writes it */
export const dayText = (day: string) =>
  new Intl.DateTimeFormat(window.CD.lang, { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(day),
  );

/** "SEA MONSTER" is "Sea monster" in the middle of other text; a name in small letters stays as it is */
export function readable(name: string, lang: string) {
  const isLoud = name === name.toLocaleUpperCase(lang) && name !== name.toLocaleLowerCase(lang);
  return isLoud ? name.slice(0, 1) + name.slice(1).toLocaleLowerCase(lang) : name;
}
