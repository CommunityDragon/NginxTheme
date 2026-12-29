// Where the champions, traits, items and augments of a Teamfight Tactics set are (src/extensions/tftset),
// for the pages that link to them, and the language of their texts.
import { riotLocale } from "./localized";

/** the versions that have them; the extension's manifest has the same list */
const VERSIONS = /^tft\/(?:latest|pbe|18\.7|(?:19|[2-9]\d)\.\d+)$/;

/** whether the version ("tft/latest") has them and the visitor did not turn the page off */
export const hasSet = (version: string) =>
  VERSIONS.test(version) && !window.CD.disabledExtensions.tftset;

/** the page of one of them */
export const setPageUrl = (version: string, kind: string, key: string) =>
  `/${version}/?view=tftset&${kind}=${key}`;

/** languages of the site that Teamfight Tactics has no texts in */
const WITHOUT_TEXTS = /^(?:|el_gr|ro_ro|id_id)$/;

/** Riot's name of the language the texts are in */
export const setLocale = () => (WITHOUT_TEXTS.test(riotLocale()) ? "en_us" : riotLocale());
