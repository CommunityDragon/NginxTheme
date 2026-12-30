// The server's lists of names, that champions, abilities, items, cards and the like are found with: which
// patches have one, in which language, and those read so far.
import { riotLocale } from "../../../lib/localized.ts";
import { hasNumbers } from "../../../lib/numbers-url.ts";
import { cardsLocale, hasCards } from "../../../lib/runeterra.ts";
import { askService } from "../../../lib/service.ts";
import { hasSkins, skinsLocale } from "../../../lib/skins.ts";
import { hasSet, setLocale } from "../../../lib/tft-set.ts";
import { fightersLocale, hasFighters } from "../../../lib/two-xko.ts";
import { agentsLocale, hasAgents } from "../../../lib/valorant.ts";
import { isShown } from "./pages.ts";
import { type Names, readNames, readyForSearch, type Thing, withFaces } from "./things.ts";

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

/** whether the server has a list of names for the patch */
export const hasList = (patch: string) => hasNames(patch) || hasSkins(patch);

const askNames = async (url: string, signal: AbortSignal) =>
  (await askService<{ names: Thing[] }>(url, signal)).names;

/** what players of League collect; the oldest patches are not in all languages */
async function loadCollectibles(patch: string, signal: AbortSignal) {
  const urlIn = (locale: string) => `/${patch}/cdragon/collectibles/${locale}.json`;
  const names = await askNames(urlIn(skinsLocale()), signal).catch(() =>
    askNames(urlIn("en_us"), signal),
  );
  return names.map((thing): Thing => ({ ...thing, isCollected: true }));
}

/** one list is as good as both when the other is not there */
export async function loadNames(patch: string, signal: AbortSignal) {
  const parts = await Promise.all([
    hasNames(patch)
      ? askNames(`/${patch}/cdragon/names/${localeOf(patch)}.json`, signal).catch(() => [])
      : [],
    hasSkins(patch) ? loadCollectibles(patch, signal).catch(() => []) : [],
  ]);

  const things = parts.flat().filter((thing) => isShown(patch, thing));
  const names = readNames(hasAgents(patch) ? readyForSearch(things) : withFaces(things));
  if (things.length > 0) {
    lists.set(patch, names);
  }
  return names;
}
