// Where League's skins, chromas, icons, emotes and everything else players collect are (src/extensions/skins),
// for the pages that link to them, and the language of their texts.

import { riotLocale } from "./localized.ts";
import { viewRoot } from "./view-root.ts";

/** every patch we have, the first of which is 7.1; the extension's manifest has the same */
const PATCHES = /^lol\/(?:latest|pbe|[7-9]\.\d+|\d\d\.\d+)$/;

/** whether the patch ("lol/latest") has them and the visitor did not turn the page off */
export const hasSkins = (patch: string) =>
  PATCHES.test(patch) && !window.CD.disabledExtensions.skins;

/** the page of one of them: ("lol/latest", "skin", "103015"). That of a chroma is the one of its skin, which
 *  finds it by its number */
export const skinsPageUrl = (patch: string, kind: string, key: string) =>
  `${viewRoot(patch)}?view=skins&${kind === "chroma" ? "skin" : kind}=${encodeURIComponent(key)}`;

/** the first patch of which the 3D viewer (src/extensions/model) can read the models */
const FIRST_MODELS = 1012;

/** whether the patch's skins can be looked at in 3D */
export function hasSkinModels(patch: string) {
  const [season, number] = patch
    .slice(patch.indexOf("/") + 1)
    .split(".")
    .map(Number);
  return Number.isNaN(season) || season * 100 + number >= FIRST_MODELS;
}

/** the numbers of the skins that game modes have copies of, which have no page */
const COPIES_FROM = 1_000_000;

/** the page of a skin or a chroma by its number, undefined without one */
export const skinPageOf = (patch: string, id: number) =>
  hasSkins(patch) && id < COPIES_FROM ? skinsPageUrl(patch, "skin", String(id)) : undefined;

/** all skins of a champion: `alias` is its name in the files ("MonkeyKing") */
export const championSkinsUrl = (patch: string, alias: string) =>
  `${viewRoot(patch)}?view=skins&of=${alias.toLowerCase()}`;

/** Riot's name of the language the texts are in; a patch that does not have it yet is in English */
export const skinsLocale = () => riotLocale() || "en_us";
