// The hook that finds champions, abilities, items, cards and the like by name (./things.ts has them all): it
// reads the server's list of names and makes the rows that stand above the files.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { augmentLook } from "../../../components/AugmentTints";
import { langAttributeOf, riotLocale } from "../../../lib/localized";
import { abilityId, championNumbersUrl, hasNumbers } from "../../../lib/numbers-url";
import { cardsLocale, cardsPageUrl, hasCards } from "../../../lib/runeterra";
import { askService } from "../../../lib/service";
import { hasSkins, skinsLocale, skinsPageUrl } from "../../../lib/skins";
import { hasSoundLists, soundListUrl } from "../../../lib/sounds-url";
import { hasSet, setLocale, setPageUrl } from "../../../lib/tft-set";
import { fightersLocale, fightersPageUrl, hasFighters } from "../../../lib/two-xko";
import { agentsLocale, agentsPageUrl, hasAgents } from "../../../lib/valorant";
import type { Translate } from "./strings";
import {
  type Match,
  type Names,
  readNames,
  readyForSearch,
  type Thing,
  thingsFor,
  withFaces,
} from "./things";
import type { Row } from "./types";

/** the lists read so far, by patch: the palette opens with them */
const lists = new Map<string, Names>();

const isSet = (patch: string) => patch.startsWith("tft/");

const isRuneterra = (patch: string) => patch.startsWith("lor/");

const isTwoXko = (patch: string) => patch.startsWith("2xko/");

const isValorant = (patch: string) => patch.startsWith("val/");

function localeOf(patch: string) {
  if (isTwoXko(patch)) {
    return fightersLocale();
  }
  if (isValorant(patch)) {
    return agentsLocale();
  }
  if (isRuneterra(patch)) {
    return cardsLocale();
  }
  return isSet(patch) ? setLocale(patch) : riotLocale() || "en_us";
}

/** in Legends of Runeterra the names of keywords and runes are in the list too, which have no page */
const RUNETERRA_KINDS = [
  "champion",
  "card",
  "relic",
  "power",
  "item",
  "adventure",
  "guardian",
  "board",
  "cardback",
  "emote",
  "icon",
];

/** how much skins cost, which VALORANT's files say of no skin */
const WITHOUT_PAGE = "tier";

const hasPage = (patch: string, { kind }: { kind: string }) =>
  isRuneterra(patch) ? RUNETERRA_KINDS.includes(kind) : kind !== WITHOUT_PAGE;

/** whether the server has a list of names for the patch */
const hasNames = (patch: string) =>
  [hasNumbers, hasSet, hasCards, hasFighters, hasAgents].some((has) => has(patch));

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
async function loadNames(patch: string, signal: AbortSignal) {
  const parts = await Promise.all([
    hasNames(patch)
      ? askNames(`/${patch}/cdragon/names/${localeOf(patch)}.json`, signal).catch(() => [])
      : [],
    hasSkins(patch) ? loadCollectibles(patch, signal).catch(() => []) : [],
  ]);

  const things = parts.flat().filter((thing) => hasPage(patch, thing));
  const names = readNames(isValorant(patch) ? readyForSearch(things) : withFaces(things));
  if (things.length > 0) {
    lists.set(patch, names);
  }
  return names;
}

/** what the things are found with */
interface Asked {
  patch: string;
  /** the field's text; "" while only a folder is searched */
  text: string;
  /** files that answer the text are on screen */
  hasFiles: boolean;
}

/** The rows of the things that fit. A list of names that arrives when files are on screen already is
 *  used from the next letter on, so that nothing moves under the pointer. */
export function useThings({ patch, text, hasFiles }: Asked, translate: Translate): Row[] {
  const [names, setNames] = useState(() => lists.get(patch));
  const used = useRef({ text, names });

  useEffect(() => {
    setNames(lists.get(patch));
    if (lists.has(patch) || !(hasNames(patch) || hasSkins(patch))) {
      return;
    }
    const closed = new AbortController();
    // without the names the search still finds files
    loadNames(patch, closed.signal).then(setNames, () => undefined);
    return () => closed.abort();
  }, [patch]);

  if (used.current.text !== text || !hasFiles) {
    used.current = { text, names };
  }
  const inUse = used.current.names;
  const matches = useMemo(() => (inUse ? thingsFor(inUse, text) : []), [inUse, text]);
  return matches.flatMap((match, place) => [
    rowOf(patch, match, translate),
    ...(place === 0 ? soundsRow(patch, match, translate) : []),
  ]);
}

/** who has a list of sounds of their own */
const SPEAKERS = ["champion", "fighter", "agent"];

/** the voice lines of the one that fits best, right below its page */
function soundsRow(patch: string, match: Match, translate: Translate): Row[] {
  const { kind, key } = match.thing;
  if (!SPEAKERS.includes(kind) || !hasSoundLists(patch)) {
    return [];
  }
  const url = soundListUrl(patch, key);
  const page = rowOf(patch, match, translate);
  return [{ ...page, key: `t${url}`, url, view: url, folder: translate("tools.sounds") }];
}

function rowOf(patch: string, { thing, name }: Match, translate: Translate): Row {
  const url = urlOf(patch, thing);
  return {
    key: `t${url}/${thing.name}`,
    url,
    view: url,
    icon: "page",
    picture: thing.icon && `/${patch}/${thing.icon}`,
    look: lookOf(patch, thing),
    name,
    folder: aboutOf(patch, thing, translate),
    lang: langAttributeOf(localeOf(patch)),
    isPage: true,
    isCollected: thing.isCollected,
  };
}

/** white on nothing in the game's files */
const SIGNS = ["trait", "augment", "taunt", "emote", "fuse"];
const VALORANT_SIGNS = ["ability", "shield", "currency"];

/** traits and augments are signs without a background of their own, and so are 2XKO's taunts, emotes and fuses;
 *  the art of Runeterra's spells, powers and icons is round */
function lookOf(patch: string, { kind, tier, icon, isCollected }: Thing) {
  if (isCollected) {
    return undefined;
  }
  if (isRuneterra(patch)) {
    return kind === "icon" || icon?.includes("/illustrations/") ? "is-round" : undefined;
  }
  if (isValorant(patch)) {
    return VALORANT_SIGNS.includes(kind) ? "is-sign" : undefined;
  }
  if (kind === "augment" && isSet(patch)) {
    return augmentLook(tier);
  }
  return SIGNS.includes(kind) ? "is-sign" : undefined;
}

/** its own page; an ability is on its champion's, a move on its fighter's */
function urlOf(patch: string, { kind, key, slot, isCollected }: Thing) {
  if (isCollected) {
    return skinsPageUrl(patch, kind, key);
  }

  if (isTwoXko(patch)) {
    return fightersPageUrl(patch, kind, key);
  }
  if (isValorant(patch)) {
    return agentsPageUrl(patch, kind, key);
  }
  if (isRuneterra(patch)) {
    return cardsPageUrl(patch, kind, key);
  }

  if (isSet(patch)) {
    return setPageUrl(patch, kind === "ability" ? "champion" : kind, key);
  }
  if (kind === "champion") {
    return championNumbersUrl(patch, key);
  }
  if (kind === "ability") {
    return `${championNumbersUrl(patch, key)}#${abilityId(slot ?? "")}`;
  }
  return `/${patch}/?view=numbers&${kind}=${key}`;
}

/** the line under its name */
function aboutOf(patch: string, { kind, slot, about = "" }: Thing, translate: Translate) {
  if (kind === "champion" || kind === "fighter" || kind === "agent") {
    return about;
  }
  if (kind === "ability") {
    return `${about} · ${slotName(slot, translate)}`;
  }
  // those of League are "summoner icons"
  const word = kind === "icon" && isRuneterra(patch) ? "playerIcon" : kind;
  const label = translate(`palette.${word}`);
  // a weapon's class is in capitals
  return about && kind !== "weapon" ? `${label} · ${about}` : label;
}

function slotName(slot: string | undefined, translate: Translate) {
  if (slot === undefined) {
    return translate("palette.ability");
  }
  return slot === "P" ? translate("palette.passive") : slot;
}
