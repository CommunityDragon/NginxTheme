// The server's lists of names, that champions, abilities, items, cards and the like are found with: which
// patches have one, in which language, and those read so far.
import { hasUnits, loadUnits, unitIcon } from "../../../lib/league-units.ts";
import { riotLocale } from "../../../lib/localized.ts";
import { hasNumbers } from "../../../lib/numbers-url.ts";
import { cardsLocale, hasCards } from "../../../lib/runeterra.ts";
import { readNameList } from "../../../lib/search-words.ts";
import { hasSkins, skinsLocale } from "../../../lib/skins.ts";
import { hasCollection } from "../../../lib/tft-collection.ts";
import { hasSet, setLocale } from "../../../lib/tft-set.ts";
import { fightersLocale, hasFighters } from "../../../lib/two-xko.ts";
import { agentsLocale, hasAgents } from "../../../lib/valorant.ts";
import { isShown } from "./pages.ts";
import {
  type Names,
  readNames,
  readyForSearch,
  type Thing,
  withFaces,
  withoutLevels,
} from "./things.ts";

/** the lists read so far, by patch: the palette opens with them */
export const lists = new Map<string, Names>();

/** the language of the names */
export function localeOf(patch: string) {
  if (hasFighters(patch)) {
    return fightersLocale();
  }
  if (hasAgents(patch)) {
    return agentsLocale();
  }
  if (hasCards(patch)) {
    return cardsLocale();
  }
  return patch.startsWith("tft/") ? setLocale(patch) : riotLocale() || "en_us";
}

const hasNames = (patch: string) =>
  [hasNumbers, hasSet, hasCards, hasFighters, hasAgents].some((has) => has(patch));

/** whether what players collect has a list of its own, as it has in League and in Teamfight Tactics */
const hasCollectibles = (patch: string) => hasSkins(patch) || hasCollection(patch);

/** whether the server has a list of names for the patch */
export const hasList = (patch: string) =>
  hasNames(patch) || hasUnits(patch) || hasCollectibles(patch);

const askNames = async (url: string, signal: AbortSignal) => readNameList<Thing>(url, signal);

/** what players collect; League's oldest patches are not in all languages */
async function loadCollectibles(patch: string, signal: AbortSignal) {
  const urlIn = (locale: string) => `/${patch}/cdragon/collectibles/${locale}.json`;
  const locale = hasSkins(patch) ? skinsLocale() : localeOf(patch);
  const names = await askNames(urlIn(locale), signal).catch(() => askNames(urlIn("en_us"), signal));
  return withoutLevels(names).map((thing): Thing => ({ ...thing, isCollected: true }));
}

/** one list is as good as both when the other is not there */
export async function loadNames(patch: string, signal: AbortSignal) {
  const parts = await Promise.all([
    hasNames(patch)
      ? askNames(`/${patch}/cdragon/names/${localeOf(patch)}.json`, signal).catch(() => [])
      : [],
    hasUnits(patch)
      ? loadUnits(patch, signal)
          .then(({ units }) =>
            units.map(
              (unit): Thing => ({
                kind: "unit",
                key: unit.id,
                name: unit.name,
                english: unit.englishName,
                search: unit.search,
                icon: unitIcon(unit),
                about: unit.key,
              }),
            ),
          )
          .catch(() => [])
      : [],
    hasCollectibles(patch) ? loadCollectibles(patch, signal).catch(() => []) : [],
  ]);

  const things = parts.flat().filter((thing) => isShown(patch, thing));
  const names = readNames(hasAgents(patch) ? readyForSearch(things) : withFaces(things));
  if (things.length > 0) {
    lists.set(patch, names);
  }
  return names;
}
