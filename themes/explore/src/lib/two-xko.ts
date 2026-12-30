// Where 2XKO's fighters, skins and collectibles are (src/extensions/fighters), for the pages that link to
// them, and the language of their texts.
import { localeIn } from "./game-language.ts";
import { riotLocale } from "./localized.ts";

/** every version has them; the extension's manifest has the same */
const VERSIONS = /^2xko\/(?:latest|\d+\.\d+\.\d+)$/;

/** whether the version ("2xko/latest") has them and the visitor did not turn the page off */
export const hasFighters = (version: string) =>
  VERSIONS.test(version) && !window.CD.disabledExtensions.fighters;

/** the kinds of files, and what one of each is called in addresses and in cdragon/names */
export const KIND_WORDS = {
  fighters: "fighter",
  skins: "skin",
  taunts: "taunt",
  stickers: "sticker",
  cards: "card",
  titles: "title",
  avatar: "clothes",
  emotes: "emote",
  finishers: "finisher",
  stages: "stage",
  fuses: "fuse",
} as const;

/** the page of one of them: ("2xko/latest", "sticker", "arcade_vi"). A move is on the page of its fighter,
 *  and has its id in front: "ahri/foxfire_blast" */
export function fightersPageUrl(version: string, kind: string, key: string) {
  const [first, second] = key.split("/").map(encodeURIComponent);
  const thing = kind === "move" ? `fighter=${first}&move=${second}` : `${kind}=${first}`;
  return `/${version}/?view=fighters&${thing}`;
}

/** the languages of the site that 2XKO has had texts in for long, besides English */
const WITH_TEXTS = /^(?:ar_ae|de_de|es_es|es_mx|fr_fr|ja_jp|ko_kr|pt_br|th_th|tr_tr|zh_tw)$/;

/** Riot's name of the language the texts are in. Without Simplified Chinese in the game, who reads that reads the
 *  Traditional one more easily than English */
export function fightersLocale() {
  const locale = localeIn("2xko", WITH_TEXTS);
  return riotLocale() === "zh_cn" && locale !== "zh_cn" ? "zh_tw" : locale;
}
