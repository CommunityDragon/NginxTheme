// The hook that finds champions, abilities, items, cards and the like by name (./things.ts has them all): it
// reads the server's list of names and makes the rows that stand above the files.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { augmentLook } from "../../../components/AugmentTints";
import { langAttributeOf } from "../../../lib/localized";
import { abilityId, championNumbersUrl } from "../../../lib/numbers-url";
import { cardsPageUrl } from "../../../lib/runeterra";
import { skinsPageUrl } from "../../../lib/skins";
import { hasSoundLists, soundListUrl } from "../../../lib/sounds-url";
import { setPageUrl } from "../../../lib/tft-set";
import { fightersPageUrl } from "../../../lib/two-xko";
import { agentsPageUrl } from "../../../lib/valorant";
import {
  hasList,
  isRuneterra,
  isSet,
  isTwoXko,
  isValorant,
  lists,
  loadNames,
  localeOf,
} from "./name-lists";
import type { Translate } from "./strings";
import { type Match, type Thing, thingsFor } from "./things";
import type { Row } from "./types";

/** what the things are found with */
interface Asked {
  patch: string;
  /** the field's text; "" while only a folder is searched */
  text: string;
  /** files that answer the text are on screen */
  hasFiles: boolean;
  /** what the text is the id of (./use-id-thing.ts) */
  withId?: Thing;
}

/** The rows of the things that fit. A list of names that arrives when files are on screen already is
 *  used from the next letter on, so that nothing moves under the pointer. */
export function useThings({ patch, text, hasFiles, withId }: Asked, translate: Translate): Row[] {
  const [names, setNames] = useState(() => lists.get(patch));
  const used = useRef({ text, names });

  useEffect(() => {
    setNames(lists.get(patch));
    if (lists.has(patch) || !hasList(patch)) {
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
  const matches = useMemo(() => {
    if (withId) {
      return [{ thing: withId, name: wholeName(withId) }];
    }
    return inUse ? thingsFor(inUse, text) : [];
  }, [inUse, text, withId]);
  return matches.flatMap((match, place) => [
    rowOf(patch, match, translate),
    ...(place === 0 ? soundsRow(patch, match, translate) : []),
  ]);
}

/** with nothing to mark in it */
const wholeName = ({ name }: Thing) => ({ text: name, start: 0, end: name.length, ranges: [] });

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
  const label = translate(`palette.${wordOf(patch, kind)}`);
  // a weapon's class is in capitals
  return about && kind !== "weapon" ? `${label} · ${about}` : label;
}

/** those of League are "summoner icons", and a colour is one of a skin */
function wordOf(patch: string, kind: Thing["kind"]) {
  if (kind === "colour") {
    return "skin";
  }
  return kind === "icon" && isRuneterra(patch) ? "playerIcon" : kind;
}

function slotName(slot: string | undefined, translate: Translate) {
  if (slot === undefined) {
    return translate("palette.ability");
  }
  return slot === "P" ? translate("palette.passive") : slot;
}
