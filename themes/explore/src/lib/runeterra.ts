// Where Legends of Runeterra's cards and The Path of Champions are (src/extensions/cards), for the pages
// that link to them, and the language of their texts.
import { riotLocale } from "./localized.ts";

/** the versions that have them; the extension's manifest has the same list */
const VERSIONS = /^lor\/(?:latest|1\.1[1-9]\.\d+|[2-9]\.\d+\.\d+|\d{2,}\.\d+\.\d+)$/;

/** whether the version ("lor/latest") has them and the visitor did not turn the page off */
export const hasCards = (version: string) =>
  VERSIONS.test(version) && !window.CD.disabledExtensions.cards;

/** the page of one of them: ("lor/latest", "relic", "R0006") */
export const cardsPageUrl = (version: string, kind: string, key: string) =>
  `/${version}/?view=cards&${kind}=${encodeURIComponent(key)}`;

/** the languages of the site that Legends of Runeterra has texts in, besides English */
const WITH_TEXTS =
  /^(?:de_de|es_es|es_mx|fr_fr|it_it|ja_jp|ko_kr|pl_pl|pt_br|ru_ru|th_th|tr_tr|vi_vn|zh_cn|zh_tw)$/;

/** Riot's name of the language the texts are in */
export const cardsLocale = () => (WITH_TEXTS.test(riotLocale()) ? riotLocale() : "en_us");
