// The game's own names and pictures of its companions and wards, in the page's language.
import { gameDataRoot, lolGameDataUrl } from "../../../lib/game-data";
import { getLocalized, langAttributeOf } from "../../../lib/localized";
import type { SharedBank } from "./service";
import {
  type Companion,
  hasOfficialNames,
  type OfficialNames,
  officialNames,
  type Ward,
} from "./shared";

/** the names of the banks the game has names for, and their language (undefined: the page's) */
export interface OfficialList {
  names: OfficialNames;
  lang?: string;
}

/** the names for the banks of a patch; none when the patch has no such data */
export async function loadOfficialNames(patch: string, banks: SharedBank[]): Promise<OfficialList> {
  if (!hasOfficialNames(banks)) {
    return { names: new Map() };
  }
  const root = `${gameDataRoot(patch)}v1/`;
  const [[companions, locale], [wards]] = await Promise.all([
    getLocalized<Companion[]>(`${root}companions.json`),
    getLocalized<Ward[]>(`${root}ward-skins.json`),
  ]);

  const names = officialNames(banks, companions, wards);
  for (const official of names.values()) {
    official.icon = lolGameDataUrl(patch, official.icon);
  }
  return { names, lang: langAttributeOf(locale) };
}
