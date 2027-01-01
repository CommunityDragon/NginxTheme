// Where the champions, traits, items and augments of a Teamfight Tactics set are (src/extensions/tftset),
// for the pages that link to them, and the language of their texts.

import { localeIn } from "./game-language.ts";
import { langAttributeOf, riotLocale } from "./localized.ts";
import { oldSetOf } from "./tft-old-sets.ts";
import { byVersion } from "./versions.ts";
import { viewRoot } from "./view-root.ts";

/** the versions of its own client that have them; the extension's manifest has the same list */
const VERSIONS = /^tft\/(?:latest|pbe|18\.7|(?:19|[2-9]\d)\.\d+)$/;

/** whether the version ("tft/latest") has them and the visitor did not turn the page off */
export const hasSet = (version: string) =>
  VERSIONS.test(version) && !window.CD.disabledExtensions.tftset;

/** the same for a patch of League ("lol/12.4") from when Teamfight Tactics was a part of it */
export const hasOldSet = (version: string) =>
  oldSetOf(version) !== "" && !window.CD.disabledExtensions.tftset;

/** the page of one of them */
export const setPageUrl = (version: string, kind: string, key: string) =>
  `${viewRoot(version)}?view=tftset&${kind}=${key}`;

/** the languages of the site that the client of Teamfight Tactics has had texts in for long */
const WITH_TEXTS = /^(?!el_gr|ro_ro|id_id)/;
const ENGLISH = "en_us";

/** languages that League got later: since which patch, and what to read before it */
const LATER: Record<string, { since: string; before: string }> = {
  vi_vn: { since: "12.17", before: "vn_vn" },
  id_id: { since: "15.1", before: ENGLISH },
};

/** Riot's name of the language the texts of a version are in */
export function setLocale(version: string) {
  const locale = riotLocale();
  if (oldSetOf(version) === "") {
    return localeIn("tft", WITH_TEXTS);
  }

  const later = LATER[locale];
  const [, patch] = version.split("/");
  return later && byVersion(patch, later.since) < 0 ? later.before : locale || ENGLISH;
}

/** their lang attribute when they are not in the page's language; vn_vn is what Riot called vi_vn */
export const setTextLang = (version: string) =>
  langAttributeOf(setLocale(version).replace("vn_vn", "vi_vn"));
