// The hook that finds champions, abilities, traits, items, runes and augments by name: it reads the
// server's list of names and makes the rows that stand above the files.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { augmentLook } from "../../../components/AugmentTints";
import { langAttributeOf, riotLocale } from "../../../lib/localized";
import { abilityId, championNumbersUrl, hasNumbers } from "../../../lib/numbers-url";
import { askService } from "../../../lib/service";
import { hasSet, setLocale, setPageUrl } from "../../../lib/tft-set";
import type { Translate } from "./strings";
import { type Match, type Names, readNames, type Thing, thingsFor } from "./things";
import type { Row } from "./types";

/** the lists read so far, by patch: the palette opens with them */
const lists = new Map<string, Names>();

const isSet = (patch: string) => patch.startsWith("tft/");

const localeOf = (patch: string) => (isSet(patch) ? setLocale() : riotLocale() || "en_us");

async function loadNames(patch: string, signal: AbortSignal) {
  const url = `/${patch}/cdragon/names/${localeOf(patch)}.json`;
  const names = readNames((await askService<{ names: Thing[] }>(url, signal)).names);
  lists.set(patch, names);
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
    if (lists.has(patch) || !(hasNumbers(patch) || hasSet(patch))) {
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
  return matches.map((match) => rowOf(patch, match, translate));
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
    folder: aboutOf(thing, translate),
    lang: langAttributeOf(localeOf(patch)),
    isPage: true,
  };
}

/** traits and augments are signs without a background of their own */
function lookOf(patch: string, { kind, tier }: Thing) {
  if (kind === "augment" && isSet(patch)) {
    return augmentLook(tier);
  }
  return kind === "trait" || kind === "augment" ? "is-sign" : undefined;
}

/** its own page; an ability is on its champion's */
function urlOf(patch: string, { kind, key, slot }: Thing) {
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
function aboutOf({ kind, slot, about = "" }: Thing, translate: Translate) {
  if (kind === "champion") {
    return about;
  }
  if (kind === "ability") {
    return `${about} · ${slotName(slot, translate)}`;
  }
  const label = translate(`palette.${kind}`);
  return about ? `${label} · ${about}` : label;
}

function slotName(slot: string | undefined, translate: Translate) {
  if (slot === undefined) {
    return translate("palette.ability");
  }
  return slot === "P" ? translate("palette.passive") : slot;
}
